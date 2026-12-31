'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import PageHeader from '@/components/PageHeader';
import { useApiQuery } from '@/hooks/useApiQuery';
import AlertsCard from './_components/AlertsCard';
import DomainsCard from './_components/DomainsCard';
import EmptyState from './_components/EmptyState';
import { RANGE_DAYS, type DashboardRange } from './_components/RangeSelector';
import SourcesCard from './_components/SourcesCard';
import StatsStrip from './_components/StatsStrip';
import TrendCard from './_components/TrendCard';
import VerdictsCard from './_components/VerdictsCard';
import type { DashboardPayload } from './_components/types';

interface DashboardClientProps {
  initialData: DashboardPayload;
}

// SSR loads the default range (14 d), and only that one reuses initialData as a fallback.
const DEFAULT_RANGE: DashboardRange = '14d';

const ROW = 'grid gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]';

export default function DashboardClient({ initialData }: DashboardClientProps) {
  const t = useTranslations('dashboard');
  const [range, setRange] = useState<DashboardRange>(DEFAULT_RANGE);

  const { data, error, refetch } = useApiQuery<DashboardPayload>(
    `/dashboard/summary?trend_days=${RANGE_DAYS[range]}`,
    { fallbackData: range === DEFAULT_RANGE ? initialData : undefined }
  );

  // Only the trend depends on the range, so the rest keeps the last figures while a range loads or fails.
  const [dashboard, setDashboard] = useState(initialData);
  if (data !== null && data !== initialData && data !== dashboard)
    setDashboard(data);

  if (dashboard.kpis.total_analyses === 0) return <EmptyState />;

  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        subtitle={t('subtitle')}
      />
      <StatsStrip kpis={dashboard.kpis} />
      <div className={ROW}>
        <AlertsCard items={dashboard.alerts} />
        <div className="flex min-w-0 flex-col gap-5">
          <VerdictsCard distribution={dashboard.verdict_distribution} />
          <SourcesCard items={dashboard.source_breakdown} />
        </div>
      </div>
      <div className={ROW}>
        <TrendCard
          trend={data?.trend ?? null}
          range={range}
          failed={error !== null}
          onRangeChange={setRange}
          onRetry={refetch}
        />
        <DomainsCard items={dashboard.domain_breakdown} />
      </div>
    </div>
  );
}
