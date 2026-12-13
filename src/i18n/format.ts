import { format as formatDateFns } from 'date-fns';
import { enUS, ru as ruDf } from 'date-fns/locale';
import type { Locale } from './locales';

const BCP47: Record<Locale, string> = {
  en: 'en-US',
  ru: 'ru-RU',
};

/** Weekday is the first token in our date formats — capitalize for ru-RU. */
export function capitalizeFirstLetter(text: string, locale: Locale): string {
  if (!text) return text;
  return text.replace(/^(\p{L})/u, ch => ch.toLocaleUpperCase(BCP47[locale]));
}

export function formatDisplayDate(dateString: string, locale: Locale): string {
  try {
    const formatted = new Date(`${dateString}T00:00:00`).toLocaleDateString(
      BCP47[locale],
      {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
      },
    );
    return capitalizeFirstLetter(formatted, locale);
  } catch {
    return dateString;
  }
}

export function formatShortWeekdayDate(dateString: string, locale: Locale): string {
  try {
    const formatted = new Date(dateString).toLocaleDateString(BCP47[locale], {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return capitalizeFirstLetter(formatted, locale);
  } catch {
    return dateString;
  }
}

export function formatMatchTime(dateString: string, locale: Locale): string {
  return new Date(dateString).toLocaleTimeString(BCP47[locale], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatMatchDayMonth(dateString: string, locale: Locale): string {
  return new Date(dateString).toLocaleDateString(BCP47[locale], {
    month: 'short',
    day: 'numeric',
  });
}

/** Date strip: two-letter weekday, upper case (ПН, СР, ЧТ / MO, TU). */
export function formatWeekdayShortUpper(date: Date, locale: Locale): string {
  const dfLocale = locale === 'ru' ? ruDf : enUS;
  return formatDateFns(date, 'EEEEEE', { locale: dfLocale })
    .replace(/\./g, '')
    .slice(0, 2)
    .toLocaleUpperCase(BCP47[locale]);
}

export function formatKickoff(dateString: string, locale: Locale): string {
  const formatted = new Date(dateString).toLocaleString(BCP47[locale], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return capitalizeFirstLetter(formatted, locale);
}