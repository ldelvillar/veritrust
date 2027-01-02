import { useTranslations } from 'next-intl';
import { useState } from 'react';
import DashboardCard from './DashboardCard';
import RangeSelector, {
  RANGE_DAYS,
  type DashboardRange,
} from './RangeSelector';
import { CredibilityChart, VolumeChart } from './TrendCharts';
import type { DashboardPayload } from './types';

export default function TrendCard({
  trend,
}: {
  trend: DashboardPayload['trend'];
}) {
  const t = useTranslations('dashboard');
  const [range, setRange] = useState<DashboardRange>('14d');
  const days = RANGE_DAYS[range];
  const shown = trend.slice(-days);

  return (
    <DashboardCard
      title={t('trend', { days })}
      actions={<RangeSelector value={range} onChange={setRange} />}
    >
      <div className="@container flex-1 px-5 pt-1 pb-5">
        {shown.every(point => point.total === 0) ? (
          <p className="flex min-h-56 items-center justify-center text-sm font-medium text-muted">
            {t('trendEmpty')}
          </p>
        ) : (
          <div className="grid gap-8 @lg:grid-cols-2 @lg:gap-6">
            <VolumeChart data={shown} />
            <CredibilityChart data={shown} />
          </div>
        )}
      </div>
    </DashboardCard>
  );
}
