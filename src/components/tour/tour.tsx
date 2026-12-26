import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { useTourStore } from '../../stores/tour';
import { CoachTip } from '../coach-tip/coach-tip';
import styles from './tour.module.css';
import { TOUR_STEPS } from './tour-steps';

/** Сколько ждём появления цели шага, прежде чем тихо его пропустить. */
const TARGET_TIMEOUT = 4000;
/** Верхняя и нижняя «мёртвые зоны»: подпись не должна уезжать под шапку и панель. */
const TOP_SAFE = 96;
const BOTTOM_SAFE = 96;

/**
 * Сценарий-онбординг: сам переводит приложение на нужный экран и подсвечивает
 * элемент подписью. Навигация на время тура заблокирована, поэтому подпись
 * никуда не пропадает: она просто пересчитывает положение, когда вёрстка
 * двигается.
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

    if (step.dynamic === 'firstVisible') {
      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>(target),
      );

      for (const node of nodes) {
        // Проверяем строку матча целиком: подпись не должна цепляться к
        // строке, которая видна наполовину или зажата под залипшим заголовком.
        const row = node.closest<HTMLElement>('[role="button"]') ?? node;
        const rect = row.getBoundingClientRect();
        if (rect.height < 40) continue;
        if (rect.top < TOP_SAFE) continue;
        if (rect.bottom > vh - BOTTOM_SAFE) continue;

        const cx = rect.left + rect.width / 2;
        const probes = [
          document.elementFromPoint(cx, rect.top + 3),
          document.elementFromPoint(cx, rect.bottom - 3),
        ];
        const fullyVisible = probes.every(
          probe => !!probe && (row === probe || row.contains(probe)),
        );
        if (!fullyVisible) continue;

        return node;
      }
      return null;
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

    // Показываем якорь и один раз пересчитываем его после анимаций вёрстки
    // (например, сворачивание фильтров при возврате на шаг назад) — иначе
    // рамки остаются на старых местах.
    const showAnchor = () => {
      // Уже показанную карточку пустой якорь не гасит: вёрстка могла ещё
      // меняться (панель раскрывается) — просто оставляем подпись как есть.
      const nextAnchor = resolveAnchor();
      if (nextAnchor) setAnchor(nextAnchor);
      if (settleTimer) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        if (!cancelled) setRevision(value => value + 1);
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

      const poll = () => {
        if (cancelled) return;

        if (panelAnimating()) {
          timer = window.setTimeout(poll, 100);
          return;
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
    };
  }, [step, actions, index, isLast, next, finish, resolveAnchor]);

  // Вёрстка двигается (прокрутка, раскрытие панелей, ресайз) — подпись не
  // прячем, а просто пересчитываем её положение на следующем кадре.
  useEffect(() => {
    if (!step) return;

    let raf = 0;
    const recalc = () => {
      raf = 0;
      // Пока экран грузит данные, подпись не нужна — её покажет эффект загрузки.
      if (useTourStore.getState().busy) return;

      if (step.centered) {
        setReady(true);
        return;
      }

      const nextAnchor = resolveAnchor();
      if (nextAnchor) setAnchor(nextAnchor);
      setRevision(value => value + 1);
    };

    const schedule = () => {
      if (raf) return;
      raf = requestAnimationFrame(recalc);
    };

    const scroller = document.querySelector('.list-scroll');
    const observer = scroller ? new ResizeObserver(schedule) : null;
    if (scroller && observer) observer.observe(scroller);

    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    window.addEventListener('transitionend', schedule, true);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('transitionend', schedule, true);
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
