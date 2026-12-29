/** Заставка висит полсекунды, чтобы её успели увидеть на быстром старте. */
const MIN_SPLASH_MS = 500;
/** Если первый экран не готов дольше — уступаем место спиннеру. */
const MAX_SPLASH_MS = 1000;

/** Фон заставки: iOS красит им панель вокруг островка через theme-color. */
export const SPLASH_THEME_COLOR = {
	dark: '#013b57',
	light: '#f1f1f1',
} as const;
/** Цвет шапки приложения после заставки. */
export const APP_THEME_COLOR = { dark: '#013b57', light: '#e9ecef' } as const;

let hideRequested = false;

const currentTheme = (): 'dark' | 'light' =>
	document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

const setThemeColor = (color: string) => {
	document
		.querySelector('meta[name="theme-color"]')
		?.setAttribute('content', color);
};

export const isSplashActive = () =>
	document.documentElement.classList.contains('app-splash-active');

/** Hide the HTML splash (mirrors RN SplashScreen.hide()). */
export const hideSplash = () => {
	const el = document.getElementById('app-splash');
	if (!el || el.dataset.hidden === '1') {
		return;
	}
	el.dataset.hidden = '1';
	el.classList.add('app-splash-hide');
	document.documentElement.classList.remove('app-splash-active');
	setThemeColor(APP_THEME_COLOR[currentTheme()]);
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
