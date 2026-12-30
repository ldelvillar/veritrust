'use client';

import { useTranslations } from 'next-intl';

import { useAnalysisEmails } from '@/hooks/useAnalysisEmails';

export default function AnalysisEmailsCard() {
  const t = useTranslations('account.analysisEmails');
  const { enabled, canSave, setEnabled } = useAnalysisEmails();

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
          checked={enabled}
          disabled={!canSave}
          onChange={event => void setEnabled(event.target.checked)}
          className="relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-faint transition before:absolute before:top-1 before:left-1 before:size-5 before:rounded-full before:bg-white before:transition-transform checked:bg-primary-fill checked:before:translate-x-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
        />
      </div>
    </section>
  );
}
