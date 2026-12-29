'use client';

import { useTranslations } from 'next-intl';
import DownloadIcon from '@/assets/Download';
import ShieldIcon from '@/assets/Shield';
import Spinner from '@/assets/Spinner';
import WarningIcon from '@/assets/Warning';
import Button from '@/components/Button';

interface ExportDataCardProps {
  // null if the Plan hides part of the History and the total is unknown.
  totalCount: number | null;
  isExporting: boolean;
  errorMessage: string | null;
  onExport: () => void;
}

export default function ExportDataCard({
  totalCount,
  isExporting,
  errorMessage,
  onExport,
}: ExportDataCardProps) {
  const t = useTranslations('account.export');
  const tHistory = useTranslations('history');
  const isEmpty = totalCount === 0;
  const isDisabled = isExporting || isEmpty;

  return (
    <section
      aria-labelledby="cuenta-export-title"
      className="rounded-2xl border border-line bg-card p-6 shadow-[0_1px_2px_rgba(18,33,31,.05),0_10px_30px_rgba(18,33,31,.06)] md:p-7"
    >
      <div className="flex items-start gap-3.5">
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"
        >
          <DownloadIcon className="size-5" />
        </span>
        <div className="min-w-0">
          <h2
            id="cuenta-export-title"
            className="text-lg font-bold tracking-tight text-ink"
          >
            {t('title')}
          </h2>
          <p className="mt-1 text-sm font-medium text-muted">{t('text')}</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <p className="flex min-w-50 flex-1 items-start gap-2 text-xs font-medium text-muted">
          <ShieldIcon
            className="mt-px size-4 shrink-0 text-faint"
            aria-hidden
          />
          {t('note')}
        </p>
        <Button
          variant="ghost"
          onClick={onExport}
          disabled={isDisabled}
          aria-busy={isExporting}
        >
          {isExporting ? (
            <Spinner className="size-4 animate-spin" aria-hidden />
          ) : (
            <DownloadIcon className="size-4" aria-hidden />
          )}
          {isExporting ? tHistory('exporting') : t('button')}
        </Button>
      </div>

      {isEmpty ? (
        <p className="mt-3.5 text-sm font-semibold text-muted">{t('empty')}</p>
      ) : null}

      {errorMessage ? (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-sm font-semibold text-danger-ink"
        >
          <WarningIcon className="mt-px size-4 shrink-0" aria-hidden />
          {errorMessage}
        </p>
      ) : null}
    </section>
  );
}
