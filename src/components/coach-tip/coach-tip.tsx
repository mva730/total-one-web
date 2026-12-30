import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
	TOUR_BADGE,
	TOUR_CARD,
	TOUR_RING,
	TOUR_TEXT,
	TOUR_TITLE,
} from '../../shared/constants/testids';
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
	/** Карточка выше якоря (стрелка вниз) или ниже него (стрелка вверх). */
	above: boolean;
	/** Рамки подсветки: одна или все видимые элементы по селектору. */
	rings: Rect[];
	/** Если под якорем мало места — карточка ниже этой высоты, текст скроллится. */
	maxHeight?: number;
};

const clamp = (value: number, min: number, max: number) =>
	Math.min(Math.max(value, min), max);

/** Та же геометрия — не дёргаем React лишний раз на каждом тике. */
const isSameLayout = (a: Layout | null, b: Layout): boolean => {
	if (!a) {
		return false;
	}
	if (
		a.top !== b.top ||
		a.left !== b.left ||
		a.above !== b.above ||
		a.rings.length !== b.rings.length ||
		a.maxHeight !== b.maxHeight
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
	/** Форма подсветки: прямоугольник, круг или общий прямоугольник. */
	outline?: 'rect' | 'circle' | 'union';
	/** Где поставить карточку относительно якоря (по умолчанию — где больше места). */
	placement?: 'auto' | 'above' | 'below';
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
	outline = 'rect',
	placement = 'auto',
	revision = 0,
	badge,
	footer,
}: CoachTipProps) => {
	const tipRef = useRef<HTMLDivElement>(null);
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
		if (!count) {
			return;
		}

		let previous = count.textContent;
		const observer = new MutationObserver(() => {
			const next = count.textContent;
			if (next === previous) {
				return;
			}
			previous = next;

			// Сначала перерисовываем рамку под новую длину строки, и только
			// следующим кадром включаем подсветку — иначе она «обрезает» текст.
			setLocalRevision((value) => value + 1);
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
			if (!hostEl) {
				return;
			}
			if (!centered && (!anchor || !anchor.isConnected)) {
				return;
			}

			const host = hostEl.getBoundingClientRect();
			// Высоту меряем без прошлого ограничения: иначе сжатая карточка
			// кажется достаточно низкой и ограничение снимается само.
			const tip = tipRef.current;
			const previousMax = tip?.style.maxHeight ?? '';
			if (tip) {
				tip.style.maxHeight = 'none';
			}
			const width = tip?.offsetWidth ?? 0;
			const height = tip?.offsetHeight ?? 0;
			if (tip) {
				tip.style.maxHeight = previousMax;
			}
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
				if (!probe) {
					return false;
				}
				if (node === probe || node.contains(probe)) {
					return true;
				}
				return !!probe.closest('[data-tour-ui]');
			};

			const visible = nodes.filter((node) => {
				const rect = node.getBoundingClientRect();
				if (rect.height < 2) {
					return false;
				}
				// Дешёвый отсев по вьюпорту; перекрытие (залипший заголовок,
				// панель тура, шапка) отсекает isFree.
				if (rect.bottom <= 0 || rect.top >= window.innerHeight) {
					return false;
				}
				return isFree(node, rect);
			});

			// Общая рамка: один прямоугольник вокруг всех найденных элементов.
			const rings =
				outline === 'union'
					? (() => {
							if (visible.length === 0) {
								return [];
							}
							const rects = visible.map((node) => node.getBoundingClientRect());
							const left = Math.min(...rects.map((r) => r.left));
							const top = Math.min(...rects.map((r) => r.top));
							const right = Math.max(...rects.map((r) => r.right));
							const bottom = Math.max(...rects.map((r) => r.bottom));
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
					: visible.map((node) => toLocal(node.getBoundingClientRect()));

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
					above: true,
					rings,
				};
				setLayout((previous) =>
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
			// Якорь к экрану подводит тур (один раз, до показа карточки) — здесь
			// только раскладка: карточка встаёт туда, где ей хватит места.
			const above =
				placement === 'above'
					? true
					: placement === 'below'
						? false
						: spaceAbove > spaceBelow;
			// Для «ниже» карточку не поднимаем на якорь: она остаётся под ним.
			// Если не влезает до низа экрана — ограничиваем высоту, текст скроллится.
			// В остальных раскладках карточка по содержимому, и при нехватке места
			// снизу её поднимаем.
			const belowTop = anchorRect.bottom - host.top + GAP;
			let top: number;
			let maxHeight: number | undefined;
			if (above) {
				top = Math.max(HEADER_SAFE, anchorRect.top - host.top - GAP - height);
			} else if (placement === 'below') {
				const floor = host.height - PAD;
				top = belowTop;
				// Целиком влезает — оставляем поле снизу. Если не хватает пары
				// пикселей, опускаем карточку к краю, но на якорь не поднимаем.
				if (height > floor - belowTop && height <= host.height - belowTop) {
					top = Math.max(belowTop, host.height - height);
				} else if (height > host.height - belowTop) {
					maxHeight = Math.max(0, host.height - belowTop);
				}
			} else {
				top = clamp(belowTop, PAD, Math.max(PAD, bottomLimit - height));
			}
			const nextLayout: Layout = {
				top,
				left,
				above,
				rings,
				maxHeight,
			};
			setLayout((previous) =>
				isSameLayout(previous, nextLayout) ? previous : nextLayout,
			);
		};

		measure();
		window.addEventListener('resize', measure);
		return () => window.removeEventListener('resize', measure);
	}, [
		anchor,
		centered,
		ringSelector,
		outline,
		placement,
		revision,
		localRevision,
	]);

	return (
		<>
			{layout?.rings.map((ring, index) => (
				<div
					// Рамки однотипные и пересчитываются при показе — ключ по порядку.
					key={index}
					data-testid={TOUR_RING}
					className={`${styles.hole} ${
						outline === 'circle' ? styles.holeCircle : ''
					}`}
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
				className={`${styles.tip} ${layout?.maxHeight ? styles.tipScroll : ''}`}
				data-tour-ui="card"
				data-testid={TOUR_CARD}
				style={{
					top: layout ? layout.top : -9999,
					left: layout ? layout.left : 0,
					maxHeight: layout?.maxHeight,
					visibility: layout ? 'visible' : 'hidden',
				}}
				role="note"
				aria-label={title}
			>
				{badge && (
					<span className={styles.badge} data-testid={TOUR_BADGE}>
						{badge}
					</span>
				)}
				<h3 className={styles.title} data-testid={TOUR_TITLE}>
					{title}
				</h3>
				<p className={styles.text} data-testid={TOUR_TEXT}>
					{text}
				</p>
				{footer && <div className={styles.footer}>{footer}</div>}
			</div>
		</>
	);
};
