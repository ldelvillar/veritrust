export const DEFAULT_LOCALE = 'es';

// Each language under its own name, in the order the picker lists them.
export const LOCALE_NAMES = {
  es: 'Español',
  en: 'English',
  de: 'Deutsch',
  fr: 'Français',
  it: 'Italiano',
  nl: 'Nederlands',
  nb: 'Norsk',
  da: 'Dansk',
  sv: 'Svenska',
  pl: 'Polski',
} as const;

export type Locale = keyof typeof LOCALE_NAMES;

export const LOCALES = Object.keys(LOCALE_NAMES) as Locale[];

export const LOCALE_COOKIE = 'veritrust-locale';

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && Object.hasOwn(LOCALE_NAMES, value);
}
