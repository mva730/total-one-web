import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { guardScroll } from '../tour/scroll-guard';
import styles from './coach-tip.module.css';

/** Отступы карточки от краёв — как у панели шагов (12 px). */
const PAD = 12;
/** Промежуток между якорем и карточкой. */
const GAP = 12;
/** Ниже этой линии карточку не поднимаем: там шапка, даты и фильтры. */
const HEADER_SAFE = 150;
/** Сколько места внизу занимает панель шагов: под неё карточка не заходит. */
const BAR_RESERVE = 140;


type Rect = { top: number; left: number; width: number; height: number };

type Layout = {
  top: number;
  left: number;
  /** Смещение стрелки от левого края карточки. */
  arrowX: number;
  /** Карточка выше якоря (стрелка вниз) или ниже него (стрелка вверх). */
  above: boolean;
  /** Рамки подсветки: одна или все видимые элементы по селектору. */
  rings: Rect[];
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/** Та же геометрия — не дёргаем React лишний раз на каждом тике. */
const isSameLayout = (a: Layout | null, b: Layout): boolean => {
  if (!a) return false;
  if (
    a.top !== b.top ||
    a.left !== b.left ||
    a.arrowX !== b.arrowX ||
    a.above !== b.above ||
    a.rings.length !== b.rings.length
  ) {
    return false;
  }
  return a.rings.every(
    (ring, index) =>
      ring.top === b.rings[index].top &&
      ring.left === b.rings[index].left &&
      ring.width === b.rings[index].width &&
      ring.height === b.rings[index].height,
  );
};

type CoachTipProps = {
  /** Элемент, над которым висит подпись. */
  anchor?: HTMLElement | null;
  /** По центру экрана, без привязки к элементу и без стрелки. */
  centered?: boolean;
  title: string;
  text: string;
  /** Подсветить все видимые элементы по селектору, а не только якорь. */
  ringSelector?: string | false;
  /** Одна рамка вокруг всех найденных элементов (общий прямоугольник). */
  ringUnion?: boolean;
  /** Круглая подсветка вместо прямоугольной (круглые кнопки). */
  ringCircle?: boolean;
  /** Где ставить карточку относительно якоря (по умолчанию — где больше места). */
  place?: 'above' | 'below';
  /** Счётчик от тура: меняется — пересчитываем позицию (после скролла/нажатий). */
  revision?: number;
  /** Счётчик шага над заголовком. */
  badge?: string;
  /** Кнопки шага внизу карточки. */
  footer?: ReactNode;
};

/**
 * Подпись к элементу: рамки подсветки, карточка со стрелкой и текст.
 * Кнопки шага живут в нижней панели тура, поэтому карточка ничего не
 * перехватывает и не мешает трогать интерфейс.
 */
export const CoachTip = ({
  anchor,
  centered = false,
  title,
  text,
  ringSelector,
  ringUnion = false,
  ringCircle = false,
  place,
  revision = 0,
  badge,
  footer,
}: CoachTipProps) => {
  const tipRef = useRef<HTMLDivElement>(null);
  /** Якорь, под который уже прокручивали экран: второй раз не дёргаем. */
  const scrolledForRef = useRef<HTMLElement | null>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  /** Локальный пересчёт: счётчик изменился — сразу перерисовываем рамки. */
  const [localRevision, setLocalRevision] = useState(0);

  // Счётчик матчей меняется от фильтров — подсвечиваем сам текст вспышкой.
  // Рамку не анимируем: её ширина зависит от длины строки («85 матчей» →
  // «21 матч») и пульс выглядел рваным.
  useEffect(() => {
    const count = document.querySelector<HTMLElement>(
      '[data-tour="match-count"]',
    );
    if (!count) return;

    let previous = count.textContent;
    const observer = new MutationObserver(() => {
      const next = count.textContent;
      if (next === previous) return;
      previous = next;

      // Сначала перерисовываем рамку под новую длину строки, и только
      // следующим кадром включаем подсветку — иначе она «обрезает» текст.
      setLocalRevision(value => value + 1);
      requestAnimationFrame(() => {
        count.animate(
          [
            { backgroundColor: 'rgba(47, 128, 237, 0.5)' },
            { backgroundColor: 'rgba(47, 128, 237, 0)' },
          ],
          { duration: 700, easing: 'ease-out' },
        );
      });
    });
    observer.observe(count, {
      characterData: true,
      childList: true,
      subtree: true,
    });

    return () => observer.disconnect();
  }, [ringSelector]);

  useLayoutEffect(() => {
    const measure = () => {
      const hostEl = document.querySelector('.app-shell');
      if (!hostEl) return;
      if (!centered && (!anchor || !anchor.isConnected)) return;

      const host = hostEl.getBoundingClientRect();
      const width = tipRef.current?.offsetWidth ?? 0;
      const height = tipRef.current?.offsetHeight ?? 0;
      const toLocal = (rect: DOMRect): Rect => ({
        top: rect.top - host.top,
        left: rect.left - host.left,
        width: rect.width,
        height: rect.height,
      });

      const nodes =
        ringSelector === false || !anchor
          ? []
          : ringSelector
            ? Array.from(document.querySelectorAll<HTMLElement>(ringSelector))
            : [anchor];

      // Рамку рисуем, если центр элемента не перекрыт (залипший заголовок
      // лиги). Кромки не проверяем: у инлайн-элементов вроде счётчика матчей
      // они заходят на соседние строки шапки. Подпись самого тура перекрытием
      // не считаем — подсветка под ней остаётся.
      const isFree = (node: HTMLElement, rect: DOMRect) => {
        const probe = document.elementFromPoint(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
        );
        if (!probe) return false;
        if (node === probe || node.contains(probe)) return true;
        return !!probe.closest('[data-tour-ui]');
      };

      const visible = nodes.filter(node => {
        const rect = node.getBoundingClientRect();
        if (rect.height < 2) return false;
        // Дешёвый отсев по вьюпорту; перекрытие (залипший заголовок,
        // панель тура, шапка) отсекает isFree.
        if (rect.bottom <= 0 || rect.top >= window.innerHeight) return false;
        return isFree(node, rect);
      });

      // Общая рамка: один прямоугольник вокруг всех найденных элементов.
      const rings = ringUnion
        ? (() => {
            if (visible.length === 0) return [];
            const rects = visible.map(node => node.getBoundingClientRect());
            const left = Math.min(...rects.map(r => r.left));
            const top = Math.min(...rects.map(r => r.top));
            const right = Math.max(...rects.map(r => r.right));
            const bottom = Math.max(...rects.map(r => r.bottom));
            return [
              toLocal({
                left,
                top,
                right,
                bottom,
                width: right - left,
                height: bottom - top,
              } as DOMRect),
            ];
          })()
        : visible.map(node => toLocal(node.getBoundingClientRect()));

      // Центрированный режим: карточка просто по центру, без стрелки.
      if (centered) {
        const layout: Layout = {
          top: clamp(
            (host.height - height) / 2,
            PAD,
            Math.max(PAD, host.height - height - BAR_RESERVE),
          ),
          left: clamp(
            (host.width - width) / 2,
            PAD,
            Math.max(PAD, host.width - width - PAD),
          ),
          arrowX: 0,
          above: true,
          rings,
        };
        setLayout(previous =>
          isSameLayout(previous, layout) ? previous : layout,
        );
        return;
      }

      const anchorRect = (anchor as HTMLElement).getBoundingClientRect();
      // Карточка во всю ширину: те же поля, что у панели шагов.
      const left = PAD;

      // Место над и под якорем: карточка не должна перекрывать то, что
      // подсвечиваем. Если текст не влезает — ограничиваем высоту и скроллим.
      const bottomLimit = host.height - BAR_RESERVE;
      const spaceAbove = anchorRect.top - host.top - GAP - HEADER_SAFE;
      const spaceBelow = bottomLimit - (anchorRect.bottom - host.top) - GAP;
      const available = Math.max(spaceAbove, spaceBelow, 140);

      // Не влезает рядом с подсвеченным — подводим подсветку к верху экрана
      // и пересчитываем. Один раз на якорь, чтобы не было цикла. Если сторона
      // задана шагом (шаг 2), не двигаем список вовсе: иначе прокрутка
      // зацикливалась бы со сменой якоря.
      if (!place && height > available && scrolledForRef.current !== anchor) {
        scrolledForRef.current = anchor ?? null;
        const first = ringUnion ? visible[0] : anchor;
        if (first) {
          guardScroll();
          first.scrollIntoView({ block: 'start' });
          requestAnimationFrame(measure);
          return;
        }
      }

      const above =
        place === 'above'
          ? true
          : place === 'below'
            ? false
            : spaceAbove > spaceBelow;
      // Карточка всегда по содержимому: не ужимаем её ни при каких
      // обстоятельствах. Если под якорем не хватает места — поднимаем её.
      // Стрелка смотрит на центр подсвеченного, но не убегает из карточки.
      const arrowX = clamp(
        anchorRect.left - host.left + anchorRect.width / 2 - left,
        18,
        Math.max(18, width - 18),
      );

      const nextLayout: Layout = {
        top: above
          ? Math.max(HEADER_SAFE, anchorRect.top - host.top - GAP - height)
          : clamp(
              anchorRect.bottom - host.top + GAP,
              PAD,
              Math.max(PAD, bottomLimit - height),
            ),
        left,
        arrowX,
        above,
        rings,
      };
      setLayout(previous =>
        isSameLayout(previous, nextLayout) ? previous : nextLayout,
      );
    };

    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [anchor, centered, ringSelector, ringUnion, place, revision, localRevision]);

  return (
    <>
      {layout?.rings.map((ring, index) => (
        <div
          // Рамки однотипные и пересчитываются при показе — ключ по порядку.
          key={index}
          className={`${styles.hole} ${ringCircle ? styles.holeCircle : ''}`}
          style={{
            top: ring.top,
            left: ring.left,
            width: ring.width,
            height: ring.height,
          }}
          aria-hidden="true"
        />
      ))}

      <div
        ref={tipRef}
        className={styles.tip}
        data-tour-ui="card"
        style={{
          top: layout ? layout.top : -9999,
          left: layout ? layout.left : 0,
          // Ограничение ставим, только если содержимое правда не влезает.
          visibility: layout ? 'visible' : 'hidden',
        }}
        role="note"
        aria-label={title}
      >
        {!centered && (
          <span
            className={`${styles.arrow} ${
              layout?.above ? styles.arrowDown : styles.arrowUp
            }`}
            style={{ left: layout?.arrowX }}
            aria-hidden="true"
          />
        )}
        {badge && <span className={styles.badge}>{badge}</span>}
        <h3 className={styles.title}>{title}</h3>
        <p className={styles.text}>{text}</p>
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </>
  );
};
