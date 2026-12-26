import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { useTourStore } from '../../stores/tour';
import { CoachTip } from '../coach-tip/coach-tip';
import styles from './tour.module.css';
import { guardScroll, isScrollGuarded } from './scroll-guard';
import { TOUR_STEPS } from './tour-steps';

/** Сколько ждём появления цели шага, прежде чем тихо его пропустить. */
const TARGET_TIMEOUT = 4000;
/**
 * Единая пауза-фолбэк: ждём события (scrollend, transitionend, ResizeObserver),
 * а если их не случилось — показываем подпись через это время.
 */
const SETTLE_DELAY = 300;
/** Повторный показ, если якорь не нашёлся сразу (вёрстка ещё меняется). */
const SHOW_RETRIES = 12;
const SHOW_RETRY_DELAY = 150;
/** Верхняя и нижняя «мёртвые зоны»: подпись не должна уезжать под шапку и панель. */
const TOP_SAFE = 96;
const BOTTOM_SAFE = 96;

/**
 * Сценарий-онбординг: сам переводит приложение на нужный экран и подсвечивает
 * элемент подписью. Управление — в нижней панели (шаг, «Назад», «Далее»,
 * «Пропустить»); интерфейс не блокируется, поэтому всё можно потрогать.
 */
export const Tour = () => {
  const { t } = useI18n();

  const status = useTourStore(s => s.status);
  const index = useTourStore(s => s.index);
  const actions = useTourStore(s => s.actions);
  const next = useTourStore(s => s.next);
  const prev = useTourStore(s => s.prev);
  const stop = useTourStore(s => s.stop);

  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  /** Центрированный шаг показываем сразу после подготовки, без якоря. */
  const [ready, setReady] = useState(false);
  /** Растёт после скролла/нажатия: заставляет карточку пересчитать позицию. */
  const [revision, setRevision] = useState(0);
  const busy = useTourStore(s => s.busy);

  // Выход из тура (Готово, Пропустить, Esc) всегда возвращает в расписание
  // на сегодня: после шагов можно оказаться на матче или в режиме точности.
  const finish = useCallback(() => {
    actions?.backToList();
    actions?.closeFilters();
    actions?.goToToday();
    stop();
  }, [actions, stop]);

  const step = status === 'running' ? TOUR_STEPS[index] : undefined;
  const isLast = index === TOUR_STEPS.length - 1;

  /**
   * Текущий якорь шага. Для «динамических» шагов (проценты) это первый видимый
   * по порядку элемент: при прокрутке подпись сама переезжает на следующий
   * матч, а не висит над пустотой.
   */
  const resolveAnchor = useCallback((): HTMLElement | null => {
    const target = step?.target;
    if (!target) return null;

    const vh = window.innerHeight;

    // Первый матч первой лиги: берём первый в разметке, а не первый видимый —
    // подпись должна стоять под началом списка. Если начало уехало за экран
    // (список прокрутили), подпись не показываем.
    if (step.dynamic === 'first') {
      const element = document.querySelector<HTMLElement>(target);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return null;
      if (rect.bottom <= TOP_SAFE || rect.top >= vh - BOTTOM_SAFE) return null;
      // Пока список не в начале, подпись не показываем: иначе она сначала
      // встанет «наверху» и прыгнет под первый матч после прижатия списка.
      const scroller = document.querySelector<HTMLElement>('.list-scroll');
      if (scroller && scroller.scrollTop > 0) return null;
      return element;
    }

    const element = document.querySelector<HTMLElement>(target);
    if (!element) return null;

    const rect = element.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return null;
    if (rect.bottom < 0 || rect.top > vh) return null;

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

  /** Снимает ожидание шага: его выставляет эффект шага, зовёт эффект загрузки. */
  const stopWaitingRef = useRef<(() => void) | null>(null);

  /** Актуальный резолвер якоря для эффекта загрузки. */
  const resolveRef = useRef(resolveAnchor);
  useEffect(() => {
    resolveRef.current = resolveAnchor;
  });

  // Смена даты или режима: пока экран грузит данные, подпись скрыта (включая
  // карточку-приветствие), а как только загрузка снялась — показываем снова.
  useEffect(() => {
    if (busy) {
      setAnchor(previous => (previous === null ? previous : null));
      setReady(false);
      return;
    }

    const state = useTourStore.getState();
    if (state.status !== 'running') return;

    if (TOUR_STEPS[state.index]?.centered) {
      setReady(true);
      stopWaitingRef.current?.();
      return;
    }

    // Сброс прокрутки пришедшим списком — не пользовательский скролл.
    ignoreScrollUntil.current = performance.now() + 500;

    setAnchor(resolveRef.current());
    setRevision(value => value + 1);
    // Экран уже готов — аварийный пропуск шага не нужен.
    stopWaitingRef.current?.();
  }, [busy]);

  // Шаг: сначала действия страницы, затем — по событиям — показываем подпись.
  // Никакого опроса: ждём окончание анимаций вёрстки (transitionend),
  // изменения в DOM и размер списка, и рисуем, когда всё стихло.
  useEffect(() => {
    if (!step || !actions) return;

    let cancelled = false;
    let failSafe: number | undefined;
    let observer: MutationObserver | null = null;
    let resizeObserver: ResizeObserver | null = null;

    setAnchor(null);
    setReady(false);

    // Шаг про начало списка: пока он активен, отключаем scroll anchoring —
    // иначе свёртывание фильтров над списком сдвигает scrollTop и карточка
    // оказывается не под первым матчем.
    const scrollerEl =
      step.dynamic === 'first'
        ? document.querySelector<HTMLElement>('.list-scroll')
        : null;
    if (scrollerEl) scrollerEl.style.overflowAnchor = 'none';

    /** Список для шага «первый матч» держим в начале прокрутки. */
    const pinListTop = () => {
      if (step.dynamic !== 'first') return;
      const scroller = document.querySelector<HTMLElement>('.list-scroll');
      if (!scroller || scroller.scrollTop === 0) return;
      guardScroll();
      scroller.scrollTop = 0;
    };

    /** Доезжает ли ещё вёрстка: анимации панели фильтров или самой цели. */
    const layoutAnimating = () => {
      const panels = [
        document.querySelector('[data-tour="filter-thresholds"]'),
        step.target ? document.querySelector(step.target) : null,
      ].filter((node): node is Element => !!node);
      if (panels.length === 0) return false;

      return document.getAnimations().some(animation => {
        if (!(animation instanceof CSSTransition)) return false;
        if (animation.playState !== 'running') return false;
        const node = (animation.effect as KeyframeEffect | null)?.target;
        return (
          !!node &&
          panels.some(panel => panel === node || panel.contains(node as Node))
        );
      });
    };

    const stopWaiting = () => {
      if (failSafe !== undefined) window.clearTimeout(failSafe);
      failSafe = undefined;
      observer?.disconnect();
      observer = null;
      resizeObserver?.disconnect();
      resizeObserver = null;
      window.removeEventListener('transitionend', draw, true);
      window.removeEventListener('scrollend' as string, draw);
    };

    /** Действие закончилось — рисуем. */
    const draw = () => {
      if (cancelled) return;
      // Данные ещё грузятся — покажет эффект загрузки, когда придут.
      if (useTourStore.getState().busy) return;
      // Вёрстка ещё едет — дождёмся события об окончании.
      if (layoutAnimating()) return;

      if (step.centered) {
        setReady(true);
        stopWaiting();
        return;
      }

      pinListTop();

      const nextAnchor = resolveAnchor();
      if (!nextAnchor) return;

      setAnchor(nextAnchor);
      setRevision(value => value + 1);
      stopWaiting();
    };

    const skipStep = () => {
      if (isLast) finish();
      else next();
    };

    stopWaitingRef.current = stopWaiting;

    void (async () => {
      for (const action of step.prepare ?? []) {
        await actions[action]();
        if (cancelled) return;
      }

      if (step.dynamic === 'first') pinListTop();

      // Свёрнутую панель внутри цели раскрываем сами — но только после того,
      // как отрисовались действия шага (openFilters/openAccuracy), иначе
      // увидим ещё старое «свёрнуто» и закроем панель обратно.
      await new Promise<void>(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      if (cancelled) return;

      const collapsed = step.target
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

      draw();

      // Страховка на случай, если цель так и не появилась (нет матчей, нет
      // сети): шаг пропускаем. Один таймер, без опроса. Центрированному шагу
      // цель не нужна — он показывается сразу.
      if (!step.centered) {
        failSafe = window.setTimeout(() => {
          if (!cancelled) skipStep();
        }, TARGET_TIMEOUT);
      }
    })();

    return () => {
      cancelled = true;
      stopWaiting();
      stopWaitingRef.current = null;
      if (scrollerEl) scrollerEl.style.overflowAnchor = '';
    };
  }, [step, actions, index, isLast, next, finish, resolveAnchor]);

  // Прокрутка и нажатия: подпись сразу убираем, а показываем снова, когда
  // вёрстка устоялась. Ждём реальные события (scrollend, transitionend,
  // изменение размера списка), 300 мс — только фолбэк.
  useEffect(() => {
    if (!step) return;

    let timer: number | undefined;
    const scroller = document.querySelector('.list-scroll');

    // Пересчёт по факту: якорь мог смениться, а вёрстка — съехать.
    // Если якоря пока нет (вёрстка не устоялась), пробуем ещё раз — иначе
    // подпись могла бы остаться скрытой до следующего действия пользователя.
    const show = (delay: number, left: number) => {
      timer = window.setTimeout(() => {
        // Пока экран грузит данные, подпись не показываем вовсе:
        // её покажет эффект загрузки, когда данные придут.
        if (useTourStore.getState().busy) return;

        // Центрированная карточка не привязана к элементу — просто показываем.
        if (step.centered) {
          setReady(true);
          return;
        }

        const nextAnchor = resolveAnchor();
        if (nextAnchor) {
          setAnchor(previous =>
            previous === nextAnchor ? previous : nextAnchor,
          );
          setRevision(value => value + 1);
          return;
        }

        if (left > 0) show(SHOW_RETRY_DELAY, left - 1);
      }, delay);
    };

    const scheduleShow = (delay: number) => {
      if (timer) window.clearTimeout(timer);
      show(delay, SHOW_RETRIES);
    };

    const hideNow = () => {
      setAnchor(previous => (previous === null ? previous : null));
      setReady(false);
    };

    // Пользователь начал двигать список — прячем, 300 мс это только фолбэк
    // на случай, если события «всё устоялось» не будет.
    const handleScroll = () => {
      // Карточку-приветствие прокрутка не прячет.
      if (step.centered) return;
      // Прокрутка, которую сделала сама карточка, — не действие пользователя.
      if (isScrollGuarded()) return;
      // Сброс прокрутки пришедшим списком — не пользовательский скролл.
      if (performance.now() < ignoreScrollUntil.current) return;
      hideNow();
      scheduleShow(SETTLE_DELAY);
    };

    // Нажатие: интерфейс живой, поэтому прячем подпись только там, где экран
    // перекладывается (панели, вкладки) — иначе рамки «плывут». Клики по
    // лигам, строкам матчей и порогам подпись не убирают.
    const handleClick = (event: Event) => {
      const target = event.target;
      // Клики по самому туру (карточка, панель) ничего не прячут.
      if (target instanceof Element && target.closest('[data-tour-ui]')) return;
      // Программный клик (тур сам раскрывает свёрнутую панель) — не нажатие
      // пользователя: подпись из-за него не прячем.
      if (!event.isTrusted) return;
      // Прячем только там, где экран перекладывается: свёртывание/раскрытие
      // панелей и переключение вкладок (они помечены data-tour-reflow).
      // Клики по лигам, строкам матчей и порогам подпись не убирают.
      if (!(target instanceof Element) || !target.closest('[data-tour-reflow]')) {
        return;
      }

      hideNow();
      scheduleShow(SETTLE_DELAY);
    };

    // Событие «всё устоялось»: показываем сразу, фолбэк отменяем.
    const handleSettled = () => {
      if (timer) window.clearTimeout(timer);
      show(0, SHOW_RETRIES);
    };

    // transitionend ловим только от раскрытия панелей (grid-template-rows),
    // иначе его дёргают микро-анимации кнопок.
    const handleTransitionEnd = (event: TransitionEvent) => {
      if (event.propertyName !== 'grid-template-rows') return;
      handleSettled();
    };

    // Размер списка изменился (раскрылась панель, пришли данные) — сразу
    // пересчитываем рамки, иначе они остаются на старых координатах.
    const handleListResize = () => {
      setRevision(value => value + 1);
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
    if (scroller && observer) observer.observe(scroller);

    return () => {
      if (timer) window.clearTimeout(timer);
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
    if (!step) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [step, finish]);

  if (!step) return null;

  // Навигация на время тура заблокирована, поэтому экран шага не теряется:
  // показываем карточку, как только экран не грузится.
  const cardVisible = !busy && (step.centered ? ready : !!anchor);

  return (
    <>
      {cardVisible && (
        <CoachTip
          anchor={anchor}
          centered={step.centered}
          badge={t('tour.step', { n: index + 1, total: TOUR_STEPS.length })}
          title={t(step.title)}
          text={t(step.text)}
          ringSelector={step.ring}
          ringUnion={step.ringUnion}
          below={step.below}
          revision={revision}
          footer={
            <>
              {/* Выход из онбординга. */}
              <button type="button" className={styles.exit} onClick={finish}>
                {t('tour.skip')}
              </button>

              {index > 0 && (
                <button type="button" className={styles.back} onClick={prev}>
                  {t('tour.back')}
                </button>
              )}

              <button
                type="button"
                className={styles.next}
                onClick={() => {
                  if (isLast) finish();
                  else next();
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
