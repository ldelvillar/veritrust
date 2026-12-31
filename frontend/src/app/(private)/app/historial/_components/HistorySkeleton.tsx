import { useTranslations } from 'next-intl';
import PageHeader from '@/components/PageHeader';

// Skeleton rows with the same silhouette as the results list.
export function SkeletonRows({ count = 8 }: { count?: number }) {
  return (
    <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-4 px-4 py-3 lg:py-2.5 lg:pr-3 lg:pl-5"
        >
          <div className="skeleton size-10 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2.25">
            <div className="skeleton h-3.5 w-[70%] rounded-md" />
            <div className="skeleton h-3 w-[38%] rounded-md" />
          </div>
          <div className="skeleton hidden h-6 w-23 shrink-0 rounded-full lg:block" />
          <div className="skeleton size-9 shrink-0 rounded-lg lg:w-18" />
        </div>
      ))}
    </div>
  );
}

export default function HistorySkeleton() {
  const t = useTranslations('history');

  return (
    <div>
      <div className="mb-6">
        <PageHeader
          eyebrow={t('eyebrow')}
          title={t('title')}
          subtitle={t('subtitle')}
        />
      </div>

      <div className="mb-5 flex items-center gap-2.75 text-sm font-semibold text-muted">
        <span
          className="size-4.5 shrink-0 animate-spin rounded-full border-[2.5px] border-primary/20 border-t-primary"
          aria-hidden
        />
        <span>{t('loading')}</span>
      </div>

      <div className="skeleton mb-3 h-11 rounded-xl" />

      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <div className="skeleton h-11.5 min-w-0 flex-[1_1_100%] rounded-xl lg:flex-1" />
        <div className="skeleton h-11.5 flex-1 rounded-xl lg:w-28 lg:flex-none" />
        <div className="skeleton h-11.5 flex-1 rounded-xl lg:w-43 lg:flex-none" />
      </div>

      <SkeletonRows />
    </div>
  );
}
