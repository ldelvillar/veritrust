'use client';

import { useTranslations } from 'next-intl';
import CheckIcon from '@/assets/Check';
import TrashIcon from '@/assets/Trash';
import WarningIcon from '@/assets/Warning';
import { usePlanFormat } from '@/hooks/usePlanFormat';

interface DangerZoneCardProps {
  // null if the Plan hides part of the History and the total is unknown.
  totalCount: number | null;
  // 'all' means everything was deleted without knowing the total.
  deletedCount: number | 'all' | null;
  onRequestDelete: () => void;
}

export default function DangerZoneCard({
  totalCount,
  deletedCount,
  onRequestDelete,
}: DangerZoneCardProps) {
  const t = useTranslations('account.danger');
  const { formatCount } = usePlanFormat();
  const isEmpty = totalCount === 0;

  return (
    <section
      aria-labelledby="cuenta-danger-title"
      className="rounded-2xl border border-danger/30 bg-[linear-gradient(180deg,var(--color-danger-soft),var(--color-card)_120px)] p-6 shadow-sm md:p-7"
    >
      <div className="flex items-start gap-3.5">
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-danger-soft text-danger-ink"
        >
          <WarningIcon className="size-5" />
        </span>
        <div className="min-w-0">
          <h2
            id="cuenta-danger-title"
            className="text-lg font-bold tracking-tight text-ink"
          >
            {t('title')}
          </h2>
          <p className="mt-1 text-sm font-medium text-muted">
            {t.rich('text', {
              b: chunks => <strong className="text-body">{chunks}</strong>,
            })}
          </p>
        </div>
      </div>

      <div className="mt-5 border-t border-danger/20 pt-5">
        {deletedCount !== null ? (
          <p
            role="status"
            className="mb-4 flex items-start gap-2 rounded-xl bg-success-soft px-3.5 py-3 text-sm font-semibold text-success-ink"
          >
            <CheckIcon className="mt-px size-4 shrink-0" aria-hidden />
            {deletedCount === 'all'
              ? t('deletedAll')
              : t('deleted', {
                  count: deletedCount,
                  number: formatCount(deletedCount),
                })}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <p className="flex min-w-50 flex-1 items-start gap-2 text-xs font-medium text-muted">
            <TrashIcon
              className="mt-px size-4 shrink-0 text-faint"
              aria-hidden
            />
            {isEmpty
              ? t('nothing')
              : totalCount === null
                ? t('willDeleteAll')
                : t('willDelete', {
                    count: totalCount,
                    number: formatCount(totalCount),
                  })}
          </p>
          <button
            type="button"
            onClick={onRequestDelete}
            disabled={isEmpty}
            aria-haspopup="dialog"
            className="inline-flex items-center gap-2 rounded-xl bg-danger px-4 py-2.5 text-sm font-bold text-white shadow-[0_6px_16px_var(--tw-shadow-color)] shadow-danger/25 transition hover:bg-danger-fill-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger-ink disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
          >
            <TrashIcon className="size-4" aria-hidden />
            {t('button')}
            {totalCount !== null && !isEmpty ? (
              <span className="ml-0.5 rounded-full bg-black/20 px-2 py-px text-xs font-extrabold">
                {formatCount(totalCount)}
              </span>
            ) : null}
          </button>
        </div>
      </div>
    </section>
  );
}
