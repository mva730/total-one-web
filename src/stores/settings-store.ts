import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Locale } from '../i18n/locales';
import { webStorage } from '../common/web-storage';

export type Theme = 'light' | 'dark';

interface SettingsStore {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;

  locale: Locale;
  setLocale: (locale: Locale) => void;

  isSettingsOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      theme: 'light',
      locale: 'ru',

      setTheme: theme => set({ theme }),

      toggleTheme: () =>
        set({
          theme: get().theme === 'light' ? 'dark' : 'light',
        }),

      setLocale: locale => set({ locale }),

      isSettingsOpen: false,
      openSettings: () => set({ isSettingsOpen: true }),
      closeSettings: () => set({ isSettingsOpen: false }),
    }),
    {
      name: 'settings-storage',
      storage: createJSONStorage(() => webStorage),
      partialize: state => ({ theme: state.theme, locale: state.locale }),
    },
  ),
);