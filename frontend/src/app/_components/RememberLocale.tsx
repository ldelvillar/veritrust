'use client';

import { useEffect } from 'react';

import { saveLocaleCookie } from '@/i18n/localeCookie';
import { DEFAULT_LOCALE, LOCALE_COOKIE, type Locale } from '@/i18n/locales';

/** Carry the language of the public page being read over to sign-in and the app. */
export default function RememberLocale({ locale }: { locale: Locale }) {
  useEffect(() => {
    // Spanish is what they show without a cookie, so a visitor who never left it gets none.
    if (
      locale !== DEFAULT_LOCALE ||
      document.cookie.includes(`${LOCALE_COOKIE}=`)
    ) {
      saveLocaleCookie(locale);
    }
  }, [locale]);
  return null;
}
