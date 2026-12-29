'use client';

import { useTranslations } from 'next-intl';
import { usePlanFormat } from '@/hooks/usePlanFormat';
import Button from '@/components/Button';
import { usePlan } from '@/hooks/usePlan';
import { UPGRADE_HREF, usedThisMonth } from '@/lib/plan';

// Below this fraction of the Allowance the meter warns that little is left.
const LOW_REMAINING_RATIO = 0.2;

export default function PlanMeter({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations('plan');
  const { formatCount, formatDate, formatShortDate } = usePlanFormat();
  const { plan, limits, usage } = usePlan();
  if (!plan || !limits || !usage) return null;

  const allowance = limits.analyses_per_month;
  const used = usedThisMonth(limits, usage);
  const isFree = plan.plan === 'free';
  const isLow = usage.remaining <= allowance * LOW_REMAINING_RATIO;
  const percent = Math.min(100, Math.round((used / allowance) * 100));
  const remaining = formatCount(usage.remaining);

  return (
    <div className="mb-3.5 rounded-2xl border border-line bg-surface p-4">
      <h2 className="text-sm leading-snug font-bold tracking-tight text-ink">
        {t('left', { count: usage.remaining, number: remaining })}
      </h2>
      <div
        role="progressbar"
        aria-label={t('usedLabel')}
        aria-valuemin={0}
        aria-valuemax={allowance}
        aria-valuenow={used}
        className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line-strong"
      >
        <div
          className={`h-full rounded-full ${isLow ? 'bg-warning' : 'bg-primary'}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="mt-1.5 flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-xs leading-tight text-muted">
        <span className="whitespace-nowrap">
          {t('used', {
            used: formatCount(used),
            total: formatCount(allowance),
          })}
        </span>
        <span
          className="whitespace-nowrap"
          title={t('renewsOn', { date: formatDate(usage.resets_at) })}
        >
          {t('renewsShort', { date: formatShortDate(usage.resets_at) })}
        </span>
      </div>
      {isFree && (
        <>
          <p className="mt-1 mb-3 text-xs leading-snug text-muted">
            {t('improve')}
          </p>
          <Button href={UPGRADE_HREF} onClick={onNavigate} className="w-full">
            {t('seePlans')}
          </Button>
        </>
      )}
    </div>
  );
}
