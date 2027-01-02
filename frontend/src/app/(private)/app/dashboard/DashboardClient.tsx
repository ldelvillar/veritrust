'use client';

import { useTranslations } from 'next-intl';
import PageHeader from '@/components/PageHeader';
import { useApiQuery } from '@/hooks/useApiQuery';
import AlertsCard from './_components/AlertsCard';
import DomainsCard from './_components/DomainsCard';
import EmptyState from './_components/EmptyState';
import SourcesCard from './_components/SourcesCard';
import StatsStrip from './_components/StatsStrip';
import TrendCard from './_components/TrendCard';
import VerdictsCard from './_components/VerdictsCard';
import { ROW } from './_components/layout';
import { SUMMARY_PATH } from './_components/summaryPath';
import type { DashboardPayload } from './_components/types';

interface DashboardClientProps {
  initialData: DashboardPayload;
}

export default function DashboardClient({ initialData }: DashboardClientProps) {
  const t = useTranslations('dashboard');
  const { data } = useApiQuery<DashboardPayload>(SUMMARY_PATH, {
    fallbackData: initialData,
  });
  const dashboard = data ?? initialData;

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
        <TrendCard trend={dashboard.trend} />
        <DomainsCard items={dashboard.domain_breakdown} />
      </div>
    </div>
  );
}
