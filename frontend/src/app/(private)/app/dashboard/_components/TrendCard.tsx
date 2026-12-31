import { useTranslations } from 'next-intl';
import RefreshIcon from '@/assets/Refresh';
import Button from '@/components/Button';
import DashboardCard from './DashboardCard';
import RangeSelector, {
  RANGE_DAYS,
  type DashboardRange,
} from './RangeSelector';
import { CredibilityChart, VolumeChart } from './TrendCharts';
import type { DashboardPayload } from './types';

interface TrendCardProps {
  // Null until the chosen range has loaded.
  trend: DashboardPayload['trend'] | null;
  range: DashboardRange;
  failed: boolean;
  onRangeChange: (range: DashboardRange) => void;
  onRetry: () => void;
}

export default function TrendCard({
  trend,
  range,
  failed,
  onRangeChange,
  onRetry,
}: TrendCardProps) {
  const t = useTranslations('dashboard');
  const tCommon = useTranslations('common');
  const message = 'flex min-h-56 flex-col items-center justify-center gap-4';

  return (
    <DashboardCard
      title={t('trend', { days: RANGE_DAYS[range] })}
      actions={<RangeSelector value={range} onChange={onRangeChange} />}
    >
      <div className="@container flex-1 px-5 pt-1 pb-5">
        {trend === null && failed ? (
          <div role="alert" className={`${message} text-center`}>
            <div>
              <p className="text-base font-bold text-ink">{t('rangeFailed')}</p>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
                {t('rangeFailedText')}
              </p>
            </div>
            <Button variant="soft" onClick={onRetry}>
              <RefreshIcon className="size-4.5" aria-hidden />
              {tCommon('retry')}
            </Button>
          </div>
        ) : trend === null ? (
          <div role="status" className="grid gap-6 @lg:grid-cols-2">
            <span className="sr-only">{t('loading')}</span>
            <span className="skeleton block h-56 rounded-xl" />
            <span className="skeleton block h-56 rounded-xl" />
          </div>
        ) : trend.every(point => point.total === 0) ? (
          <div className={message}>
            <p className="text-sm font-medium text-muted">{t('trendEmpty')}</p>
          </div>
        ) : (
          <div className="grid gap-8 @lg:grid-cols-2 @lg:gap-6">
            <VolumeChart data={trend} />
            <CredibilityChart data={trend} />
          </div>
        )}
      </div>
    </DashboardCard>
  );
}
