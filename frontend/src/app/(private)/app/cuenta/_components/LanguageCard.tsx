'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import { useLocale, useTranslations } from 'next-intl';

import ChevronDownIcon from '@/assets/ChevronDown';
import WarningIcon from '@/assets/Warning';
import { saveLocaleCookie } from '@/i18n/localeCookie';
import { LOCALE_NAMES, LOCALES, type Locale } from '@/i18n/locales';
import { queueAccountSave } from '@/lib/accountSaves';

export default function LanguageCard() {
  const t = useTranslations('account.language');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const { user } = useUser();
  // Shown at once, until the page is in it or its save fails.
  const [chosen, setChosen] = useState<Locale | null>(null);
  const [failed, setFailed] = useState(false);

  const isChanging = chosen !== null && chosen !== locale;

  const change = async (language: Locale) => {
    if (!user) return;
    setFailed(false);
    setChosen(language);
    try {
      await queueAccountSave(() =>
        user.updateMetadata({ unsafeMetadata: { language } })
      );
    } catch {
      setChosen(null);
      setFailed(true);
      return;
    }
    // The cookie keeps the sign-in pages in the same language.
    saveLocaleCookie(language);
    router.refresh();
  };

  return (
    <section
      aria-labelledby="cuenta-idioma-title"
      className="rounded-2xl border border-line bg-card p-6 shadow-[0_1px_2px_rgba(18,33,31,.05),0_10px_30px_rgba(18,33,31,.06)] md:p-7"
    >
      <h2
        id="cuenta-idioma-title"
        className="text-lg font-bold tracking-tight text-ink"
      >
        {tCommon('language')}
      </h2>
      <p
        id="cuenta-idioma-help"
        className="mt-1 text-sm font-medium text-muted"
      >
        {t('text')}
      </p>

      <div className="relative mt-5">
        <select
          aria-labelledby="cuenta-idioma-title"
          aria-describedby="cuenta-idioma-help"
          value={chosen ?? locale}
          disabled={!user || isChanging}
          onChange={event => void change(event.target.value as Locale)}
          className="w-full cursor-pointer appearance-none rounded-xl border border-line-strong bg-surface-subtle py-2.5 pr-10 pl-3.5 text-sm font-bold text-ink transition focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/10 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          {LOCALES.map(code => (
            <option key={code} value={code} lang={code}>
              {LOCALE_NAMES[code]}
            </option>
          ))}
        </select>
        <ChevronDownIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-faint"
        />
      </div>

      {failed ? (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-sm font-semibold text-danger-ink"
        >
          <WarningIcon className="mt-px size-4 shrink-0" aria-hidden />
          {t('saveFailed')}
        </p>
      ) : null}
    </section>
  );
}
