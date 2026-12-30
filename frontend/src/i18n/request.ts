import { cookies } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';
import { getRequestConfig } from 'next-intl/server';

import { fetchAccountPreferences } from '@/lib/accountPreferences';

import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE } from './locales';

// Language saved in the account, or nothing if there is none or Clerk does not answer.
async function accountLocale(): Promise<unknown> {
  try {
    return (await fetchAccountPreferences())?.language;
  } catch (err) {
    unstable_rethrow(err);
    return undefined;
  }
}

// The account's language wins over the one last picked in this browser.
async function savedLocale(): Promise<unknown> {
  const account = await accountLocale();
  if (isLocale(account)) return account;
  return (await cookies()).get(LOCALE_COOKIE)?.value;
}

// A page that fixes its locale never reads the visitor's choice, so the public pages stay static.
export default getRequestConfig(async ({ requestLocale }) => {
  const locale = (await requestLocale) ?? (await savedLocale());
  const known = isLocale(locale) ? locale : DEFAULT_LOCALE;
  const messages = (await import(`../../messages/${known}.json`)).default;
  return { locale: known, messages, timeZone: 'Europe/Madrid' };
});
