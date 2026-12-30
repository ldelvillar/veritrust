import { defineRouting } from 'next-intl/routing';

import { DEFAULT_LOCALE, LOCALES } from './locales';

// Spanish keeps the unprefixed addresses, and nobody is redirected by their browser's language.
export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: 'as-needed',
  localeDetection: false,
  localeCookie: false,
  // The pages' own metadata lists their languages, since some exist only in Spanish.
  alternateLinks: false,
});
