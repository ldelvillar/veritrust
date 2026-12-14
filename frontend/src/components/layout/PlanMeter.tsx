'use client';

import Button from '@/components/Button';
import { usePlan } from '@/hooks/usePlan';
import {
  UPGRADE_HREF,
  formatCount,
  formatPlanDate,
  formatPlanShortDate,
  usedThisMonth,
} from '@/lib/plan';

// Below this fraction of the Allowance the meter warns that little is left.
const LOW_REMAINING_RATIO = 0.2;

export default function PlanMeter({ onNavigate }: { onNavigate?: () => void }) {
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
        {usage.remaining === 1
          ? 'Te queda 1 análisis este mes'
          : `Te quedan ${remaining} análisis este mes`}
      </h2>
      <div
        role="progressbar"
        aria-label="Análisis usados este mes"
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
          {formatCount(used)}/{formatCount(allowance)} usados
        </span>
        <span
          className="whitespace-nowrap"
          title={`Se renuevan el ${formatPlanDate(usage.resets_at)}`}
        >
          Renueva {formatPlanShortDate(usage.resets_at)}
        </span>
      </div>
      {isFree && (
        <>
          <p className="mt-1 mb-3 text-xs leading-snug text-muted">
            Mejora tu plan para aumentar tus límites
          </p>
          <Button href={UPGRADE_HREF} onClick={onNavigate} className="w-full">
            Ver planes
          </Button>
        </>
      )}
    </div>
  );
}
