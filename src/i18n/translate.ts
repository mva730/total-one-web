import { useSettingsStore } from '../stores/settings-store';
import type { Messages } from './locales/en/messages';
import { localeBundles, type Locale } from './locales';

export type MessagePath = {
  [K in keyof Messages]: Messages[K] extends string
    ? K
    : Messages[K] extends Record<string, string>
      ? `${K & string}.${keyof Messages[K] & string}`
      : never;
}[keyof Messages];

type Params = Record<string, string | number>;

function getByPath(obj: unknown, path: string): string | undefined {
  const value = path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in acc) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
  return typeof value === 'string' ? value : undefined;
}

function interpolate(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
    key in params ? String(params[key]) : `{{${key}}}`,
  );
}

/** Russian plural for match counts: 1, 2-4, 5+. */
export function pluralMatchLabel(
  count: number,
  locale: Locale,
  kind: 'default' | 'live' | 'finished',
): string {
  const m = localeBundles[locale].messages.header;
  if (locale === 'en') {
    if (count === 1) {
      if (kind === 'live') return m.liveMatch;
      if (kind === 'finished') return m.finishedMatch;
      return m.match;
    }
    if (kind === 'live') return m.liveMatchesCount;
    if (kind === 'finished') return m.finishedMatches;
    return m.matches;
  }

  const mod10 = count % 10;
  const mod100 = count % 100;
  let word: string;
  if (mod10 === 1 && mod100 !== 11) {
    word =
      kind === 'live'
        ? 'матч в лайве'
        : kind === 'finished'
          ? 'завершённый матч'
          : 'матч';
  } else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
    word =
      kind === 'live'
        ? 'матча в лайве'
        : kind === 'finished'
          ? 'завершённых матча'
          : 'матча';
  } else {
    word =
      kind === 'live'
        ? 'матчей в лайве'
        : kind === 'finished'
          ? 'завершённых матчей'
          : 'матчей';
  }
  return word;
}

export function createTranslator(locale: Locale) {
  const bundle = localeBundles[locale];
  const fallback = localeBundles.en.messages;

  const t = (path: MessagePath | string, params?: Params): string => {
    const raw =
      getByPath(bundle.messages, path) ?? getByPath(fallback, path) ?? path;
    return interpolate(raw, params);
  };

  const country = (name: string): string => {
    if (!name) return name;
    return bundle.countries[name] ?? name;
  };

  const league = (name: string): string => {
    if (!name) return name;
    return bundle.leagues[name] ?? name;
  };

  const matchStatus = (text: string): string => {
    if (text === 'Pause') return t('matchStatus.pause');
    return text;
  };

  return { t, country, league, matchStatus, locale };
}

export type Translator = ReturnType<typeof createTranslator>;

export function getTranslator(locale?: Locale): Translator {
  const loc = locale ?? useSettingsStore.getState().locale;
  return createTranslator(loc);
}