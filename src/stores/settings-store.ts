import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Locale } from '../i18n/locales';
import { webStorage } from '../common/web-storage';

export type Theme = 'light' | 'dark';

/** Тема по умолчанию — системная; если система не сообщает, светлая. */
const detectTheme = (): Theme => {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
};

/** Язык по умолчанию — системный; всё, кроме русского, открываем на английском. */
const detectLocale = (): Locale => {
  if (typeof navigator === 'undefined') return 'en';
  const language = navigator.languages?.[0] || navigator.language || '';
  return language.toLowerCase().startsWith('ru') ? 'ru' : 'en';
};

/**
 * Сохранённый выбор пользователя. Читаем синхронно до создания стора, чтобы
 * первый же кадр показывал его, а не системную тему: persist с async-хранилищем
 * гидрируется уже после монтирования и иначе давал бы вспышку.
 */
const readSavedSettings = (): { theme?: Theme; locale?: Locale } => {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw =
      window.localStorage.getItem('totalone:settings-storage') ||
      window.localStorage.getItem('settings-storage');
    const state = raw ? JSON.parse(raw)?.state : null;
    return {
      theme:
        state?.theme === 'dark' || state?.theme === 'light'
          ? state.theme
          : undefined,
      locale:
        state?.locale === 'ru' || state?.locale === 'en'
          ? state.locale
          : undefined,
    };
  } catch {
    return {};
  }
};

const savedSettings = readSavedSettings();

interface SettingsStore {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;

  locale: Locale;
  setLocale: (locale: Locale) => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      theme: savedSettings.theme ?? detectTheme(),
      locale: savedSettings.locale ?? detectLocale(),

      setTheme: theme => set({ theme }),

      toggleTheme: () =>
        set({
          theme: get().theme === 'light' ? 'dark' : 'light',
        }),

      setLocale: locale => set({ locale }),
    }),
    {
      name: 'settings-storage',
      storage: createJSONStorage(() => webStorage),
      partialize: state => ({ theme: state.theme, locale: state.locale }),
    },
  ),
);