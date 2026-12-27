/**
 * Единственное состояние показа подсказки: все решения «показать/спрятать»
 * проходят через редьюсер, а не через набор флагов в разных эффектах.
 */
export type TourView = {
	anchor: HTMLElement | null;
	ready: boolean;
	hidden: boolean;
};

export type TourViewAction =
	| { type: 'hide' }
	| { type: 'show'; anchor: HTMLElement | null; ready?: boolean }
	| { type: 'reanchor'; anchor: HTMLElement };

export const INITIAL_VIEW: TourView = { anchor: null, ready: false, hidden: true };

export const viewReducer = (
	state: TourView,
	action: TourViewAction,
): TourView => {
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
