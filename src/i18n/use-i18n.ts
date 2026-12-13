import { useMemo } from 'react';
import { useSettingsStore } from '../stores/settings-store';
import {
  formatDisplayDate,
  formatKickoff,
  formatMatchDayMonth,
  formatMatchTime,
  formatShortWeekdayDate,
} from './format';
import { createTranslator } from './translate';

export function useI18n() {
  const locale = useSettingsStore(s => s.locale);
  const setLocale = useSettingsStore(s => s.setLocale);

  return useMemo(() => {
    const core = createTranslator(locale);
    return {
      ...core,
      setLocale,
      formatDisplayDate: (date: string) => formatDisplayDate(date, locale),
      formatShortWeekdayDate: (date: string) =>
        formatShortWeekdayDate(date, locale),
      formatMatchTime: (date: string) => formatMatchTime(date, locale),
      formatMatchDayMonth: (date: string) => formatMatchDayMonth(date, locale),
      formatKickoff: (date: string) => formatKickoff(date, locale),
    };
  }, [locale, setLocale]);
}