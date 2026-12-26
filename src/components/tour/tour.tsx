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

  /**
   * Шаг «первый матч первой лиги» живёт в начале списка: прокрутка списка
   * должна стоять в нуле. Возвращает true, если её пришлось поправить —
   * тогда показ нужно повторить (свёртывание фильтров над списком сдвигает
   * scrollTop из-за browser scroll anchoring).
   */
  const pinListTop = useCallback((): boolean => {
    if (step?.dynamic !== 'first') return false;
    const scroller = document.querySelector<HTMLElement>('.list-scroll');
    if (!scroller || scroller.scrollTop === 0) return false;
    guardScroll();
    scroller.scrollTop = 0;
    return true;
  }, [step]);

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
      return;
    }

    // Сброс прокрутки пришедшим списком — не пользовательский скролл.
    ignoreScrollUntil.current = performance.now() + 500;

    setAnchor(resolveRef.current());
    setRevision(value => value + 1);
  }, [busy]);

  // Шаг: сначала действия страницы, затем ждём, пока цель появится в DOM.
  useEffect(() => {
    if (!step || !actions) return;

    let cancelled = false;
    let timer: number | undefined;
    let settleTimer: number | undefined;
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

    // Показываем якорь и один раз пересчитываем его после анимаций вёрстки
    // (например, сворачивание фильтров при возврате на шаг назад) — иначе
    // рамки остаются на старых местах.
    let topFixes = 0;
    const showAnchor = () => {
      // Список должен стоять в начале, иначе карточка окажется не под первым
      // матчем — поправляем прокрутку и пересчитываем ещё раз.
      if (topFixes < 3 && pinListTop()) {
        topFixes += 1;
        requestAnimationFrame(() => {
          if (!cancelled) showAnchor();
        });
        return;
      }
      // Уже показанную карточку пустой якорь не гасит: вёрстка могла ещё
      // меняться (панель раскрывается) — просто оставляем подпись как есть.
      const nextAnchor = resolveAnchor();
      if (nextAnchor) setAnchor(nextAnchor);
      if (settleTimer) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        if (cancelled) return;
        // Финальная сверка начала списка: анимации схлопывания панелей
        // успевают сдвинуть прокрутку уже после первого показа.
        if (topFixes < 3 && pinListTop()) {
          topFixes += 1;
          showAnchor();
          return;
        }
        setRevision(value => value + 1);
      }, 350);
    };

    const skipStep = () => {
      if (isLast) finish();
      else next();
    };

    // Панели раскрываются/сворачиваются анимацией высоты: пока она идёт,
    // координаты «плывут», поэтому ждём её окончания.
    const panelAnimating = () =>
      document.getAnimations().some(animation => {
        // Панели: transition высоты.
        const property = (animation as CSSTransition).transitionProperty;
        return property === 'grid-template-rows';
      });

    const waitForTarget = () => {
      const target = step.target;
      if (!target) return;
      const startedAt = performance.now();
      /** Верх списка на прошлом опросе: ждём, пока он перестанет ездить. */
      let lastListTop: number | null = null;

      const poll = () => {
        if (cancelled) return;

        if (panelAnimating()) {
          timer = window.setTimeout(poll, 100);
          return;
        }

        // Шаг про первый матч: фильтры над списком могут схлопываться, а
        // прокрутка — подтягиваться. Пока список едет, карточку не ставим,
        // иначе она поедет вместе с ним и потом прыгнет под матч.
        if (step.dynamic === 'first') {
          const scroller = document.querySelector<HTMLElement>('.list-scroll');
          const listTop = scroller
            ? Math.round(scroller.getBoundingClientRect().top)
            : null;
          if (listTop !== lastListTop) {
            lastListTop = listTop;
            timer = window.setTimeout(poll, 100);
            return;
          }
        }

        const element = document.querySelector<HTMLElement>(target);
        // Ждём не только появления, но и раскрытия (панель фильтров
        // анимируется высотой), иначе подпись встанет по нулевому прямоугольнику.
        if (element && element.getBoundingClientRect().height > 1) {
          const collapsed = element.querySelector<HTMLButtonElement>(
            '[aria-expanded="false"]',
          );
          if (!collapsed) {
            showAnchor();
            return;
          }

          // Панель могут раскрыть сами действия шага (сигнал из тура) —
          // даём кадр-два и проверяем ещё раз, чтобы не закрыть её кликом.
          window.setTimeout(() => {
            if (cancelled || !element.isConnected) return;
            const stillCollapsed = element.querySelector<HTMLButtonElement>(
              '[aria-expanded="false"]',
            );
            if (!stillCollapsed) {
              showAnchor();
              return;
            }
            stillCollapsed.click();
            window.setTimeout(() => {
              if (!cancelled) showAnchor();
            }, 380);
          }, 260);
          return;
        }

        // Цель не появилась (нет матчей, нет сети, нет данных) — шаг не
        // показываем, идём дальше.
        if (performance.now() - startedAt > TARGET_TIMEOUT) {
          skipStep();
          return;
        }
        timer = window.setTimeout(poll, 120);
      };

      poll();
    };

    void (async () => {
      for (const action of step.prepare ?? []) {
        await actions[action]();
        if (cancelled) return;
      }

      // Центрированная карточка ни к чему не привязана — показываем сразу.
      if (step.centered) {
        setReady(true);
        return;
      }

      // Шаг «первый матч первой лиги»: список должен стоять в начале, иначе
      // карточка окажется не под первым матчем. Ставим до поиска цели.
      if (step.dynamic === 'first') {
        const scroller = document.querySelector<HTMLElement>('.list-scroll');
        if (scroller && scroller.scrollTop !== 0) {
          guardScroll();
          scroller.scrollTo({ top: 0 });
          await new Promise<void>(resolve => {
            requestAnimationFrame(() =>
              requestAnimationFrame(() => resolve()),
            );
          });
          if (cancelled) return;
        }
      }

      // Один раз подводим цель к экрану, если она вне «рабочей» полосы.
      // Дальше подпись за прокруткой не гоняется — иначе откатывала бы её.
      const target = step.target
        ? document.querySelector<HTMLElement>(step.target)
        : null;
      if (target) {
        const rect = target.getBoundingClientRect();
        if (rect.bottom < TOP_SAFE || rect.top > window.innerHeight - BOTTOM_SAFE) {
          target.scrollIntoView({ block: 'center' });
        }
      }

      waitForTarget();
    })();

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      if (settleTimer) window.clearTimeout(settleTimer);
      if (scrollerEl) scrollerEl.style.overflowAnchor = '';
    };
  }, [step, actions, index, isLast, next, finish, resolveAnchor, pinListTop]);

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
  }, [step, resolveAnchor, pinListTop]);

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
