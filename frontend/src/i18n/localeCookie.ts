import { LOCALE_COOKIE, type Locale } from './locales';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Remember the visitor's language for the sign-in pages and the app, whose addresses don't carry it. */
export function saveLocaleCookie(locale: Locale): void {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
}

/** Whether this browser was put in the language, rather than shown it by default. */
export function isLocaleCookie(locale: Locale): boolean {
  return document.cookie.split('; ').includes(`${LOCALE_COOKIE}=${locale}`);
}
