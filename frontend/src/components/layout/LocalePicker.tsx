'use client';

import { usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';

import ChevronDownIcon from '@/assets/ChevronDown';
import { getPathname } from '@/i18n/navigation';
import { isSpanishOnly } from '@/i18n/paths';
import { saveLocaleCookie } from '@/i18n/localeCookie';
import { LOCALE_NAMES, LOCALES, type Locale } from '@/i18n/locales';

/** Address of the page being read in another language, with its query and hash, or the home page if it isn't translated. */
function pathIn(locale: Locale, current: Locale, pathname: string): string {
  const path = pathname.replace(new RegExp(`^/${current}(?=/|$)`), '') || '/';
  if (isSpanishOnly(path)) return getPathname({ locale, href: '/' });
  const { search, hash } = window.location;
  return `${getPathname({ locale, href: path })}${search}${hash}`;
}

export default function LocalePicker({ className = '' }) {
  const t = useTranslations('common');
  const locale = useLocale();
  const pathname = usePathname();

  const change = (next: Locale) => {
    saveLocaleCookie(next);
    // A full load, since each language has its own HTML document.
    window.location.assign(pathIn(next, locale, pathname));
  };

  return (
    <div className={`relative w-fit ${className}`}>
      <select
        aria-label={t('language')}
        value={locale}
        onChange={event => change(event.target.value as Locale)}
        className="cursor-pointer appearance-none rounded-xs bg-transparent py-2 pr-6 pl-2 text-xs font-semibold tracking-[0.05em] text-muted transition hover:text-primary"
      >
        {LOCALES.map(code => (
          <option key={code} value={code} lang={code}>
            {LOCALE_NAMES[code]}
          </option>
        ))}
      </select>
      <ChevronDownIcon
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-1.5 size-3 -translate-y-1/2 text-faint"
      />
    </div>
  );
}
