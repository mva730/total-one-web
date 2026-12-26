/** Минимум, который заставка висит, чтобы не мигать на быстром старте. */
const MIN_SPLASH_MS = 300;
/** Если первый экран не готов дольше — уступаем место спиннеру. */
const MAX_SPLASH_MS = 1000;

let hideRequested = false;

/** Hide the HTML splash (mirrors RN SplashScreen.hide()). */
export const hideSplash = () => {
	const el = document.getElementById('app-splash');
	if (!el || el.dataset.hidden === '1') {
		return;
	}
	el.dataset.hidden = '1';
	el.classList.add('app-splash-hide');
	window.setTimeout(() => el.remove(), 360);
};

/**
 * Скрыть заставку, когда готов первый экран (данные списка/матча, экран
 * ошибки). Раньше MIN_SPLASH_MS не прячем, дольше MAX_SPLASH_MS не держим:
 * на долгой загрузке показываем спиннер.
 */
export const hideSplashWhenReady = () => {
	if (hideRequested) {
		return;
	}
	hideRequested = true;

	const left = Math.max(0, MIN_SPLASH_MS - performance.now());
	window.setTimeout(hideSplash, left);
};

// Потолок: если первый экран так и не отчитался — отдаём экран спиннеру.
window.setTimeout(hideSplashWhenReady, MAX_SPLASH_MS);
