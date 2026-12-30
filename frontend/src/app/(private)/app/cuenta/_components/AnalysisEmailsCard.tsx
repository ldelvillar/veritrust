'use client';

import { useUser } from '@clerk/nextjs';
import { useLocale, useTranslations } from 'next-intl';

import WarningIcon from '@/assets/Warning';
import { useAccountPreference } from '@/hooks/useAccountPreference';

export default function AnalysisEmailsCard() {
  const t = useTranslations('account.analysisEmails');
  const locale = useLocale();
  const { user } = useUser();
  // The emails use the account's language, and this one only until it has any.
  const { chosen, save, failed } = useAccountPreference<boolean>(
    analysisEmails => ({ analysisEmails, emailLanguage: locale })
  );
  const saved = user?.unsafeMetadata.analysisEmails === true;

  return (
    <section
      aria-labelledby="cuenta-correos-title"
      className="rounded-2xl border border-line bg-card p-6 shadow-[0_1px_2px_rgba(18,33,31,.05),0_10px_30px_rgba(18,33,31,.06)] md:p-7"
    >
      <div className="flex items-center justify-between gap-5">
        <div>
          <h2
            id="cuenta-correos-title"
            className="text-lg font-bold tracking-tight text-ink"
          >
            {t('title')}
          </h2>
          <p
            id="cuenta-correos-help"
            className="mt-1 text-sm font-medium text-muted"
          >
            {t('text')}
          </p>
        </div>

        <input
          type="checkbox"
          role="switch"
          aria-labelledby="cuenta-correos-title"
          aria-describedby="cuenta-correos-help"
          checked={chosen ?? saved}
          disabled={!user}
          onChange={event => void save(event.target.checked)}
          className="relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-faint transition outline-none before:absolute before:top-1 before:left-1 before:size-5 before:rounded-full before:bg-white before:transition-transform checked:bg-primary-fill checked:before:translate-x-5 focus-visible:ring-4 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-60"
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
