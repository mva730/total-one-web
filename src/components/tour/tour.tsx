import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { useTourStore } from '../../stores/tour';
import { CoachTip } from '../coach-tip/coach-tip';
import {
	TOUR_BACK,
	TOUR_EXIT,
	TOUR_NEXT,
} from '../../shared/constants/testids';
import styles from './tour.module.css';
import { TOUR_STEPS } from './tour-steps';

/** Сколько ждём появления цели шага, прежде чем тихо его пропустить. */
const TARGET_TIMEOUT = 6000;
/**
 * Единая пауза-фолбэк: ждём события (scrollend, transitionend, ResizeObserver),
 * а если их не случилось — показываем подпись через это время.
 */
const SETTLE_DELAY = 300;
/** Повторный показ, если якорь не нашёлся сразу (вёрстка ещё меняется). */
const SHOW_RETRIES = 12;
const SHOW_RETRY_DELAY = 150;
/** Сколько кадров ищем якорь, если узел заменили без мутаций. */
const REATTACH_FRAMES = 10;
/** Верхняя и нижняя «мёртвые зоны»: подпись не должна уезжать под шапку и панель. */
const TOP_SAFE = 96;
const BOTTOM_SAFE = 96;

/**
 * Единственное состояние показа подсказки: все решения «показать/спрятать»
 * проходят через редьюсер, а не через набор флагов в разных эффектах.
 */
type TourView = {
	anchor: HTMLElement | null;
	ready: boolean;
	hidden: boolean;
};

type TourViewAction =
	| { type: 'hide' }
	| { type: 'show'; anchor: HTMLElement | null; ready?: boolean }
	| { type: 'reanchor'; anchor: HTMLElement };

const INITIAL_VIEW: TourView = { anchor: null, ready: false, hidden: true };

const viewReducer = (state: TourView, action: TourViewAction): TourView => {
	switch (action.type) {
		case 'hide':
			return { anchor: null, ready: false, hidden: true };

		case 'show':
			return {
				anchor: action.anchor,
				ready: action.ready ?? state.ready,
				hidden: false,
			};

		case 'reanchor':
			return { ...state, anchor: action.anchor };
	}
};

/**
 * Сценарий-онбординг: сам переводит приложение на нужный экран и подсвечивает
 * элемент подписью. Управление — в нижней панели (шаг, «Назад», «Далее»,
 * «Пропустить»); интерфейс не блокируется, поэтому всё можно потрогать.
 */
export const Tour = () => {
	const { t } = useI18n();

	const status = useTourStore((s) => s.status);
	const index = useTourStore((s) => s.index);
	const actions = useTourStore((s) => s.actions);
	const next = useTourStore((s) => s.next);
	const prev = useTourStore((s) => s.prev);
	const stop = useTourStore((s) => s.stop);

	// Пока тур идёт, на <html> висит класс: по нему CSS приглушает навигацию.
	useEffect(() => {
		if (status !== 'running') {
			return;
		}

		const root = document.documentElement;
		root.classList.add('tour-locked');

		return () => root.classList.remove('tour-locked');
	}, [status]);

	const [view, dispatch] = useReducer(viewReducer, INITIAL_VIEW);
	const { anchor } = view;
	/** Повтор шага, если цель так и не появилась (например, матч не загрузился). */
	const [attempt, setAttempt] = useState(0);
	/** Растёт после скролла/нажатия: заставляет карточку пересчитать позицию. */
	const [revision, setRevision] = useState(0);
	const busy = useTourStore((s) => s.busy);

	// Выход из тура (Готово, Пропустить, Esc) всегда возвращает в расписание
	// на сегодня: после шагов можно оказаться на матче или в режиме точности.
	const finish = useCallback(() => {
		actions?.backToList();
		actions?.closeFilters();
		actions?.goToToday();
		stop();
	}, [actions, stop]);

	const step = status === 'running' ? TOUR_STEPS[index] : undefined;
	/** Шаг без цели: карточка по центру, якоря нет. */
	const centered = !step?.target;
	const isLast = index === TOUR_STEPS.length - 1;

	/**
	 * Текущий якорь шага. Для «динамических» шагов (проценты) это первый видимый
	 * по порядку элемент: при прокрутке подпись сама переезжает на следующий
	 * матч, а не висит над пустотой.
	 */
	const resolveAnchor = useCallback((): HTMLElement | null => {
		const target = step?.target;
		if (!target) {
			return null;
		}

		const vh = window.innerHeight;

		// Шаг про вероятности: якорь — третий сверху матч, который виден на
		// экране. Карточка встаёт над ним и показывает, что именно считает модель.
		if (step.anchor === 'thirdVisible') {
			const nodes = Array.from(document.querySelectorAll<HTMLElement>(target));
			const visible: HTMLElement[] = [];

			for (const node of nodes) {
				const row = node.closest<HTMLElement>('[role="button"]') ?? node;
				const rect = row.getBoundingClientRect();
				if (rect.height < 40) {
					continue;
				}
				// Строка должна быть на экране: под шапкой и над панелью шага.
				if (rect.bottom < TOP_SAFE + 40) {
					continue;
				}
				if (rect.top > vh - BOTTOM_SAFE) {
					continue;
				}

				// И не под залипшим заголовком лиги. Сама карточка тура перекрытием
				// не считается: иначе она вытесняла бы якорь вниз и уезжала за ним.
				const probe = document.elementFromPoint(
					rect.left + rect.width / 2,
					Math.min(rect.bottom, vh - BOTTOM_SAFE) - 6,
				);
				if (!probe) {
					continue;
				}
				const onRow = row === probe || row.contains(probe);
				const byTour = !!probe.closest('[data-tour-ui]');
				if (!onRow && !byTour) {
					continue;
				}

				visible.push(node);
			}

			// Третий сверху; если матчей меньше — последний видимый.
			return visible[2] ?? visible[visible.length - 1] ?? null;
		}

		const element = document.querySelector<HTMLElement>(target);
		if (!element) {
			return null;
		}

		const rect = element.getBoundingClientRect();
		if (rect.width < 2 || rect.height < 2) {
			return null;
		}
		if (rect.bottom < 0 || rect.top > vh) {
			return null;
		}

		// Проверяем, что элемент реально виден: под открытым экраном матча строка
		// списка остаётся смонтированной.
		const probe = document.elementFromPoint(
			rect.left + rect.width / 2,
			rect.top + rect.height / 2,
		);
		return probe && (element === probe || element.contains(probe))
			? element
			: null;
	}, [step]);

	/** После загрузки список сам сбрасывает прокрутку — не считаем это скроллом. */
	const ignoreScrollUntil = useRef(0);

	// Пока карточка на экране, следим за якорем: экран может перерисоваться
	// (живые данные, смена вкладки) и узел заменится — берём новый.
	useEffect(() => {
		if (!anchor || centered) {
			return;
		}

		let frame = 0;

		// Узел могли заменить без новых мутаций: пробуем найти якорь ещё
		// несколько кадров, иначе карточка осталась бы спрятанной.
		const reattach = (left: number) => {
			const next = resolveAnchor();

			if (next) {
				dispatch({ type: 'reanchor', anchor: next });
				return;
			}

			if (left > 0) {
				frame = requestAnimationFrame(() => reattach(left - 1));
			}
		};

		const observer = new MutationObserver(() => {
			if (anchor.isConnected) {
				return;
			}

			reattach(REATTACH_FRAMES);
		});
		observer.observe(document.body, { childList: true, subtree: true });

		return () => {
			observer.disconnect();

			if (frame) {
				cancelAnimationFrame(frame);
			}
		};
	}, [anchor, centered, resolveAnchor]);

	/** Снимает ожидание шага: его выставляет эффект шага, зовёт эффект загрузки. */
	const stopWaitingRef = useRef<(() => void) | null>(null);
	/** Страховочный таймер пропуска шага: гасим, когда карточка показана. */
	const failSafeRef = useRef<number | undefined>(undefined);

	/** Актуальный резолвер якоря для эффекта загрузки. */
	const resolveRef = useRef(resolveAnchor);
	useEffect(() => {
		resolveRef.current = resolveAnchor;
	});

	// Смена даты или режима: пока экран грузит данные, подпись скрыта (включая
	// карточку-приветствие), а как только загрузка снялась — показываем снова.
	useEffect(() => {
		if (busy) {
			dispatch({ type: 'hide' });
			return;
		}

		const state = useTourStore.getState();
		if (state.status !== 'running') {
			return;
		}

		if (!TOUR_STEPS[state.index]?.target) {
			dispatch({ type: 'show', anchor: null, ready: true });
			stopWaitingRef.current?.();
			return;
		}

		// Сброс прокрутки пришедшим списком — не пользовательский скролл.
		ignoreScrollUntil.current = performance.now() + 500;

		dispatch({ type: 'show', anchor: resolveRef.current() });
		setRevision((value) => value + 1);
		// Экран уже готов — аварийный пропуск шага не нужно.
		stopWaitingRef.current?.();
		if (failSafeRef.current !== undefined) {
			window.clearTimeout(failSafeRef.current);
			failSafeRef.current = undefined;
		}
	}, [busy]);

	// Новый шаг — начинаем с первой попытки.
	useEffect(() => {
		setAttempt(0);
	}, [index]);

	// Шаг: сначала действия страницы, затем — по событиям — показываем подпись.
	// Никакого опроса: ждём окончание анимаций вёрстки (transitionend),
	// изменения в DOM и размер списка, и рисуем, когда всё стихло.
	useEffect(() => {
		if (!step || !actions) {
			return;
		}

		let cancelled = false;
		let observer: MutationObserver | null = null;
		let resizeObserver: ResizeObserver | null = null;

		dispatch({ type: 'hide' });

		/** Доезжает ли ещё вёрстка: анимации панели фильтров или самой цели. */
		const layoutAnimating = () => {
			const panels = [
				document.querySelector('[data-tour="filter-thresholds"]'),
				step.target ? document.querySelector(step.target) : null,
			].filter((node): node is Element => !!node);
			if (panels.length === 0) {
				return false;
			}

			return document.getAnimations().some((animation) => {
				if (!(animation instanceof CSSTransition)) {
					return false;
				}
				if (animation.playState !== 'running') {
					return false;
				}
				const node = (animation.effect as KeyframeEffect | null)?.target;
				return (
					!!node &&
					panels.some((panel) => panel === node || panel.contains(node as Node))
				);
			});
		};

		const stopWaiting = () => {
			if (failSafeRef.current !== undefined) {
				window.clearTimeout(failSafeRef.current);
				failSafeRef.current = undefined;
			}
			observer?.disconnect();
			observer = null;
			resizeObserver?.disconnect();
			resizeObserver = null;
			window.removeEventListener('transitionend', draw, true);
			window.removeEventListener('scrollend' as string, draw);
		};

		/** Действие закончилось — рисуем. */
		const draw = () => {
			if (cancelled) {
				return;
			}
			// Данные ещё грузятся — покажет эффект загрузки, когда придут.
			if (useTourStore.getState().busy) {
				return;
			}
			// Вёрстка ещё едет — дождёмся события об окончании.
			if (layoutAnimating()) {
				return;
			}

			if (centered) {
				dispatch({ type: 'show', anchor: null, ready: true });
				stopWaiting();
				return;
			}

			const nextAnchor = resolveAnchor();
			if (!nextAnchor) {
				return;
			}

			dispatch({ type: 'show', anchor: nextAnchor });
			setRevision((value) => value + 1);
			stopWaiting();
		};

		const skipStep = () => {
			if (isLast) {
				finish();
			} else {
				next();
			}
		};

		stopWaitingRef.current = stopWaiting;

		void (async () => {
			// Повтор: сначала уходим с экрана, на котором цель не появилась, —
			// иначе экран матча останется в состоянии ошибки и не перезапросит данные.
			if (attempt > 0) {
				await actions.backToList();
				if (cancelled) {
					return;
				}
			}

			for (const action of step.prepare ?? []) {
				await actions[action]();
				if (cancelled) {
					return;
				}
			}

			// Свёрнутую панель внутри цели раскрываем сами, но только если шаг не
			// раскрывает её своим действием (openFilters) и ничего не доезжает:
			// иначе из-за гонки с отрисовкой клик закроет только что открытую панель.
			await new Promise<void>((resolve) => {
				requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
			});
			if (cancelled) {
				return;
			}

			const opensPanel = (step.prepare ?? []).includes('openFilters');
			const collapsed =
				opensPanel || layoutAnimating()
					? null
					: step.target
						? document
								.querySelector<HTMLElement>(step.target)
								?.querySelector<HTMLButtonElement>('[aria-expanded="false"]')
						: null;
			collapsed?.click();

			// Один раз подводим цель к экрану, если она вне «рабочей» полосы.
			// Дальше подпись за прокруткой не гоняется — иначе откатывала бы её.
			const target = step.target
				? document.querySelector<HTMLElement>(step.target)
				: null;
			if (target) {
				const rect = target.getBoundingClientRect();
				if (
					rect.bottom < TOP_SAFE ||
					rect.top > window.innerHeight - BOTTOM_SAFE
				) {
					target.scrollIntoView({ block: 'center' });
				}
			}

			// Слушаем события, а не опрашиваем: DOM, размер списка, конец анимаций.
			observer = new MutationObserver(() => draw());
			observer.observe(document.body, { childList: true, subtree: true });

			const scroller = document.querySelector('.list-scroll');
			if (scroller) {
				resizeObserver = new ResizeObserver(() => draw());
				resizeObserver.observe(scroller);
			}

			window.addEventListener('transitionend', draw, true);
			// scrollend есть не везде — просто ускоряет показ, не обязателен.
			window.addEventListener('scrollend' as string, draw);

			// Страховка на случай, если цель так и не появилась (нет матчей, нет
			// сети): шаг пропускаем. Один таймер, без опроса. Взводим до отрисовки —
			// если карточка покажется, её показ таймер и погасит. Центрированному
			// шагу цель не нужна, страховка ему не нужна тоже.
			if (!centered) {
				failSafeRef.current = window.setTimeout(() => {
					failSafeRef.current = undefined;
					if (cancelled) {
						return;
					}
					// Первый промах — пробуем шаг ещё раз (экран мог не загрузиться),
					// и только потом пропускаем.
					if (attempt === 0) {
						setAttempt(1);
						return;
					}
					skipStep();
				}, TARGET_TIMEOUT);
			}

			draw();
		})();

		return () => {
			cancelled = true;
			stopWaiting();
			stopWaitingRef.current = null;
		};
	}, [step, actions, index, isLast, next, finish, resolveAnchor, attempt]);

	// Прокрутка и нажатия: подпись сразу убираем, а показываем снова, когда
	// вёрстка устоялась. Ждём реальные события (scrollend, transitionend,
	// изменение размера списка), 300 мс — только фолбэк.
	useEffect(() => {
		if (!step) {
			return;
		}

		let timer: number | undefined;
		const scroller = document.querySelector('.list-scroll');

		// Пересчёт по факту: якорь мог смениться, а вёрстка — съехать.
		// Если якоря пока нет (вёрстка не устоялась), пробуем ещё раз — иначе
		// подпись могла бы остаться скрытой до следующего действия пользователя.
		const show = (delay: number, left: number) => {
			timer = window.setTimeout(() => {
				// Пока экран грузит данные, подпись не показываем вовсе:
				// её покажет эффект загрузки, когда данные придут.
				if (useTourStore.getState().busy) {
					return;
				}

				// Центрированная карточка не привязана к элементу — просто показываем.
				if (centered) {
					dispatch({ type: 'show', anchor: null, ready: true });
					return;
				}

				const nextAnchor = resolveAnchor();
				if (nextAnchor) {
					dispatch({ type: 'show', anchor: nextAnchor });
					setRevision((value) => value + 1);
					return;
				}

				if (left > 0) {
					show(SHOW_RETRY_DELAY, left - 1);
				}
			}, delay);
		};

		const scheduleShow = (delay: number) => {
			if (timer) {
				window.clearTimeout(timer);
			}
			show(delay, SHOW_RETRIES);
		};

		const hideNow = () => dispatch({ type: 'hide' });

		// Пользователь начал двигать список — прячем, 300 мс это только фолбэк
		// на случай, если события «всё устоялось» не будет.
		const handleScroll = () => {
			// Карточку-приветствие прокрутка не прячет.
			if (centered) {
				return;
			}
			// Сброс прокрутки пришедшим списком — не пользовательский скролл.
			if (performance.now() < ignoreScrollUntil.current) {
				return;
			}
			hideNow();
			scheduleShow(SETTLE_DELAY);
		};

		// Нажатие: интерфейс живой, поэтому прячем подпись только там, где экран
		// перекладывается (панели, вкладки) — иначе рамки «плывут». Клики по
		// лигам, строкам матчей и порогам подпись не убирают.
		const handleClick = (event: Event) => {
			const target = event.target;
			// Навигация на время тура заблокирована: элементы помечены data-tour-nav.
			// Один обработчик на всё приложение вместо флагов в компонентах.
			if (target instanceof Element && target.closest('[data-tour-nav]')) {
				event.preventDefault();
				event.stopPropagation();
				return;
			}
			// Клики по самому туру (карточка, панель) ничего не прячут.
			if (target instanceof Element && target.closest('[data-tour-ui]')) {
				return;
			}
			// Программный клик (тур сам раскрывает свёрнутую панель) — не нажатие
			// пользователя: подпись из-за него не прячем.
			if (!event.isTrusted) {
				return;
			}
			// Прячем только там, где экран перекладывается: свёртывание/раскрытие
			// панелей и переключение вкладок (они помечены data-tour-reflow).
			// Клики по лигам, строкам матчей и порогам подпись не убирают.
			if (
				!(target instanceof Element) ||
				!target.closest('[data-tour-reflow]')
			) {
				return;
			}

			hideNow();
			scheduleShow(SETTLE_DELAY);
		};

		// Событие «всё устоялось»: показываем сразу, фолбэк отменяем.
		const handleSettled = () => {
			if (timer) {
				window.clearTimeout(timer);
			}
			show(0, SHOW_RETRIES);
		};

		// transitionend ловим только от раскрытия панелей (grid-template-rows),
		// иначе его дёргают микро-анимации кнопок.
		const handleTransitionEnd = (event: TransitionEvent) => {
			if (event.propertyName !== 'grid-template-rows') {
				return;
			}
			handleSettled();
		};

		// Размер списка изменился (раскрылась панель, пришли данные) — сразу
		// пересчитываем рамки, иначе они остаются на старых координатах.
		const handleListResize = () => {
			setRevision((value) => value + 1);
			scheduleShow(SETTLE_DELAY);
		};

		// Ресайз окна — тоже меняет вёрстку, прячем.
		const handleWindowResize = () => {
			hideNow();
			scheduleShow(SETTLE_DELAY);
		};

		window.addEventListener('scroll', handleScroll, true);
		window.addEventListener('click', handleClick, true);
		window.addEventListener('resize', handleWindowResize);
		// scrollend есть не везде — это ускоритель, фолбэк остаётся выше.
		window.addEventListener('scrollend' as string, handleSettled);
		scroller?.addEventListener('scrollend' as string, handleSettled);
		window.addEventListener('transitionend', handleTransitionEnd, true);

		const observer = scroller ? new ResizeObserver(handleListResize) : null;
		if (scroller && observer) {
			observer.observe(scroller);
		}

		return () => {
			if (timer) {
				window.clearTimeout(timer);
			}
			observer?.disconnect();
			window.removeEventListener('scroll', handleScroll, true);
			window.removeEventListener('click', handleClick, true);
			window.removeEventListener('resize', handleWindowResize);
			window.removeEventListener('scrollend' as string, handleSettled);
			scroller?.removeEventListener('scrollend' as string, handleSettled);
			window.removeEventListener('transitionend', handleTransitionEnd, true);
		};
	}, [step, resolveAnchor]);

	useEffect(() => {
		if (!step) {
			return;
		}
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				finish();
			}
		};
		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [step, finish]);

	if (!step) {
		return null;
	}

	// Навигация на время тура заблокирована, поэтому экран шага не теряется:
	// показываем карточку, как только экран не грузится.
	const cardVisible =
		!busy && !view.hidden && (centered ? view.ready : !!view.anchor);

	return (
		<>
			{cardVisible && (
				<CoachTip
					anchor={anchor}
					centered={centered}
					badge={t('tour.step', { n: index + 1, total: TOUR_STEPS.length })}
					title={t(step.title)}
					text={t(step.text)}
					ringSelector={step.ring}
					outline={step.outline}
					placement={step.placement}
					revision={revision}
					footer={
						<>
							{/* Выход из онбординга. */}
							<button
								type="button"
								className={styles.exit}
								data-testid={TOUR_EXIT}
								onClick={finish}
							>
								{t('tour.skip')}
							</button>

							{index > 0 && (
								<button
									type="button"
									className={styles.back}
									data-testid={TOUR_BACK}
									onClick={prev}
								>
									{t('tour.back')}
								</button>
							)}

							<button
								type="button"
								className={styles.next}
								data-testid={TOUR_NEXT}
								onClick={() => {
									if (isLast) {
										finish();
									} else {
										next();
									}
								}}
							>
								{isLast ? t('tour.done') : t('tour.next')}
							</button>
						</>
					}
				/>
			)}
		</>
	);
};
