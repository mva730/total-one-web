import { useEffect } from 'react';
import { useSettingsStore } from '../stores/settings-store';
import { Colors } from '../styles/tokens';

/** Тёмная тема: тот же тон, что и --bg (#013b57) — статус-бар iOS совпадает. */
const THEME_COLOR = { dark: '#013b57', light: Colors.gray200 } as const;

/** Mirrors the store theme onto <html>/<body> classes and the browser theme-color. */
export const useApplyTheme = () => {
  const theme = useSettingsStore(s => s.theme);

  useEffect(() => {
    const other = theme === 'dark' ? 'theme-light' : 'theme-dark';
    for (const el of [document.documentElement, document.body]) {
      el.classList.remove(other);
      el.classList.add(`theme-${theme}`);
    }
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', THEME_COLOR[theme]);
  }, [theme]);
};
