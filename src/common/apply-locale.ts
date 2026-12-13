import { useEffect } from 'react';
import { useSettingsStore } from '../stores/settings-store';

export function useApplyLocale() {
  const locale = useSettingsStore(s => s.locale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
}