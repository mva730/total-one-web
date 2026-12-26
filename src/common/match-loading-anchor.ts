/**
 * Момент, когда впервые показался индикатор загрузки экрана матча.
 * Нужен, чтобы минимальное время считалось от появления карточки, а не от
 * монтирования страницы (Suspense-фолбэк и сама страница — две ступени).
 */
let shownAt = 0;

export const markMatchLoadingShown = (): void => {
	if (!shownAt) {
		shownAt = performance.now();
	}
};

export const matchLoadingShownAt = (): number => shownAt || performance.now();

export const resetMatchLoadingAnchor = (): void => {
	shownAt = 0;
};
