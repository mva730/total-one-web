import { enCountries } from './en/countries';
import { enLeagues } from './en/leagues';
import { enMessages } from './en/messages';
import { ruCountries } from './ru/countries';
import { ruLeagues } from './ru/leagues';
import { ruMessages } from './ru/messages';

export type Locale = 'en' | 'ru';

export const LOCALES: Locale[] = ['en', 'ru'];

export const localeLabels: Record<Locale, string> = {
  en: 'English',
  ru: 'Русский',
};

export const localeBundles = {
  en: { messages: enMessages, countries: enCountries, leagues: enLeagues },
  ru: { messages: ruMessages, countries: ruCountries, leagues: ruLeagues },
} as const;