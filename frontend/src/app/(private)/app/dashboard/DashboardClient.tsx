'use client';

import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import BookIcon from '@/assets/Book';
import ListIcon from '@/assets/List';
import RefreshIcon from '@/assets/Refresh';
import ShieldIcon from '@/assets/Shield';
import SparkleIcon from '@/assets/Sparkle';
import WarningIcon from '@/assets/Warning';
import Button from '@/components/Button';
import PageHeader from '@/components/PageHeader';
import { useApiQuery } from '@/hooks/useApiQuery';
import AlertsCard from './_components/AlertsCard';
import CompactKpiCard from './_components/CompactKpiCard';
import DomainsCard from './_components/DomainsCard';
import EmptyState from './_components/EmptyState';
import FeaturedKpiCard from './_components/FeaturedKpiCard';
import RangeSelector, {
  RANGE_DAYS,
  type DashboardRange,
} from './_components/RangeSelector';
import SourcesCard from './_components/SourcesCard';
import TrendChart from './_components/TrendChart';
import VerdictDistributionCard from './_components/VerdictDistributionCard';
import type { DashboardPayload } from './_components/types';

interface DashboardClientProps {
  initialData: DashboardPayload;
}

// SSR loads the default range (14 d), and only that one reuses initialData as a fallback.
const DEFAULT_RANGE: DashboardRange = '14d';

export default function DashboardClient({ initialData }: DashboardClientProps) {
  const t = useTranslations('dashboard');
  const tCommon = useTranslations('common');
  const [range, setRange] = useState<DashboardRange>(DEFAULT_RANGE);
  const days = RANGE_DAYS[range];

  const { data, error, refetch } = useApiQuery<DashboardPayload>(
    `/dashboard/summary?trend_days=${days}`,
    { fallbackData: range === DEFAULT_RANGE ? initialData : undefined }
  );

  const dashboard = data ?? initialData;

  const sparkTotal = useMemo(
    () => dashboard.trend.slice(-7).map(t => t.total),
    [dashboard.trend]
  );
  const delta = dashboard.kpis.week_over_week_delta;
  const deltaStr = delta >= 0 ? `+${delta}%` : `${delta}%`;

  // A failed range change has no data of its own, so show an error rather than the initial range's metrics.
  if (!data && error) {
    return (
      <div className="flex w-full flex-col gap-5">
        <PageHeader
          eyebrow={t('eyebrow')}
          title={t('title')}
          subtitle={t('subtitle')}
          actions={<RangeSelector value={range} onChange={setRange} />}
        />
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-line bg-card px-8 py-16 text-center shadow-sm">
          <div className="grid size-14 place-items-center rounded-2xl bg-danger-soft text-danger-ink">
            <WarningIcon className="size-7" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-ink">{t('rangeFailed')}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              {t('rangeFailedText')}
            </p>
          </div>
          <Button onClick={() => refetch()}>
            <RefreshIcon className="size-4.5" aria-hidden />
            {tCommon('retry')}
          </Button>
        </div>
      </div>
    );
  }

  if (dashboard.kpis.total_analyses === 0) return <EmptyState />;

  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        subtitle={t('subtitle')}
        actions={<RangeSelector value={range} onChange={setRange} />}
      />

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2.25">
          <p className="pl-0.5 text-xs font-extrabold tracking-[.11em] text-faint uppercase">
            {t('volume')}
          </p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <FeaturedKpiCard
              label={t('total')}
              value={String(dashboard.kpis.total_analyses)}
              sub={t('totalSub')}
              icon={<ListIcon className="size-5.75" />}
              tint="var(--color-primary-soft)"
              color="var(--color-primary)"
              delta={{ dir: delta >= 0 ? 'up' : 'down', value: deltaStr }}
              spark={sparkTotal.length >= 2 ? sparkTotal : undefined}
              hint={t('totalHint')}
            />
            <FeaturedKpiCard
              label={t('alerts')}
              value={String(dashboard.kpis.active_alerts)}
              sub={t('alertsSub')}
              icon={<WarningIcon className="size-5.75" strokeWidth={2.2} />}
              tint="var(--color-verdict-fake-soft)"
              color="var(--color-verdict-fake-ink)"
              hint={t('alertsHint')}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2.25">
          <p className="pl-0.5 text-xs font-extrabold tracking-[.11em] text-faint uppercase">
            {t('quality')}
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <CompactKpiCard
              label={t('reliable')}
              value={`${dashboard.kpis.reliable_rate}%`}
              sub={t('reliableSub')}
              icon={<ShieldIcon className="size-4.75" strokeWidth={2.1} />}
              tint="var(--color-verdict-real-soft)"
              color="var(--color-verdict-real-ink)"
              hint={t('reliableHint')}
            />
            <CompactKpiCard
              label={t('average')}
              value={
                dashboard.kpis.average_credibility === null
                  ? '—'
                  : `${dashboard.kpis.average_credibility}%`
              }
              sub={t('averageSub')}
              icon={<SparkleIcon className="size-4.75" />}
              tint="var(--color-primary-soft)"
              color="var(--color-primary)"
              hint={t('averageHint')}
            />
            <CompactKpiCard
              label={t('coverage')}
              value={`${dashboard.kpis.average_evidence_coverage}%`}
              sub={t('coverageSub')}
              icon={<BookIcon className="size-4.75" />}
              tint="var(--color-primary-soft)"
              color="var(--color-primary)"
              hint={t('coverageHint')}
            />
          </div>
        </div>
      </div>

      <VerdictDistributionCard distribution={dashboard.verdict_distribution} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.62fr_1fr]">
        <section className="flex flex-col rounded-2xl border border-line bg-card p-6 shadow-[0_1px_2px_rgba(18,33,31,.05),0_10px_30px_rgba(18,33,31,.06)]">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg leading-tight font-bold tracking-[-0.015em] text-ink">
                {t('trend', { days })}
              </h2>
              <p className="mt-1 text-sm leading-snug text-muted">
                {t('trendText')}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                <span
                  className="size-3.25 rounded-sm"
                  style={{
                    background: 'var(--color-primary)',
                  }}
                />
                {t('trendVolume')}
              </span>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                <span className="inline-block h-0.75 w-4.5 rounded-full bg-accent" />
                {t('trendCredibility')}
              </span>
            </div>
          </div>
          {dashboard.trend.length > 0 ? (
            <TrendChart data={dashboard.trend} />
          ) : (
            <div className="flex min-h-44 items-center justify-center">
              <p className="text-sm font-medium text-muted">
                {t('trendEmpty')}
              </p>
            </div>
          )}
        </section>

        <SourcesCard
          items={dashboard.source_breakdown}
          averageCredibility={dashboard.kpis.average_credibility}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_1.1fr]">
        <DomainsCard items={dashboard.domain_breakdown} />
        <AlertsCard
          items={dashboard.alerts}
          total={dashboard.kpis.active_alerts}
        />
      </div>
    </div>
  );
}
