import { useEffect } from 'react';
import { useSettingsStore } from '../stores/settings-store';
import { APP_THEME_COLOR, isSplashActive, SPLASH_THEME_COLOR } from './splash';

/** Mirrors the store theme onto <html>/<body> classes and the browser theme-color. */
export const useApplyTheme = () => {
	const theme = useSettingsStore((s) => s.theme);

	useEffect(() => {
		const other = theme === 'dark' ? 'theme-light' : 'theme-dark';
		for (const el of [document.documentElement, document.body]) {
			el.classList.remove(other);
			el.classList.add(`theme-${theme}`);
		}
		document.documentElement.dataset.theme = theme;
		const splashActive = isSplashActive();
		document
			.querySelector('meta[name="theme-color"]')
			?.setAttribute(
				'content',
				splashActive ? SPLASH_THEME_COLOR[theme] : APP_THEME_COLOR[theme],
			);
	}, [theme]);
};
