import { cookies } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';

import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE } from './locales';

// A page that fixes its locale never reads the cookie, so the public pages stay static.
export default getRequestConfig(async ({ requestLocale }) => {
  const fixed = await requestLocale;
  const saved = fixed ?? (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(saved) ? saved : DEFAULT_LOCALE;
  const messages = (await import(`../../messages/${locale}.json`)).default;
  return { locale, messages, timeZone: 'Europe/Madrid' };
});
