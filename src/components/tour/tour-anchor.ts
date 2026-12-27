import type { TourStep } from './tour-steps';

/** Верхняя и нижняя «мёртвые зоны»: подпись не должна уезжать под шапку и панель. */
export const TOP_SAFE = 96;
export const BOTTOM_SAFE = 96;

/**
 * Текущий якорь шага. Для «динамических» шагов (проценты) это первый видимый
 * по порядку элемент: при прокрутке подпись сама переезжает на следующий
 * матч, а не висит над пустотой.
 */
export const resolveTourAnchor = (
	step: TourStep | undefined,
): HTMLElement | null => {
	const target = step?.target;
	if (!target) {
		return null;
	}

	const vh = window.innerHeight;

	if (step.anchor === 'thirdVisible') {
		const nodes = Array.from(document.querySelectorAll<HTMLElement>(target));
		const visible: HTMLElement[] = [];

		for (const node of nodes) {
			const row = node.closest<HTMLElement>('[role="button"]') ?? node;
			const rect = row.getBoundingClientRect();
			if (rect.height < 40) {
				continue;
			}
			if (rect.bottom < TOP_SAFE + 40) {
				continue;
			}
			if (rect.top > vh - BOTTOM_SAFE) {
				continue;
			}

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

	const probe = document.elementFromPoint(
		rect.left + rect.width / 2,
		rect.top + rect.height / 2,
	);
	return probe && (element === probe || element.contains(probe))
		? element
		: null;
};
