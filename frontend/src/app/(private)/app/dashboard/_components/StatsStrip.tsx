import { useTranslations } from 'next-intl';
import ChevronDownIcon from '@/assets/ChevronDown';
import ChevronUpIcon from '@/assets/ChevronUp';
import InfoHint from './InfoHint';
import type { DashboardPayload } from './types';

export default function StatsStrip({
  kpis,
}: {
  kpis: DashboardPayload['kpis'];
}) {
  const t = useTranslations('dashboard');
  const delta = kpis.week_over_week_delta;
  const DeltaIcon = delta < 0 ? ChevronDownIcon : ChevronUpIcon;

  const stats = [
    {
      label: t('total'),
      value: kpis.total_analyses,
      hint: t('totalHint'),
      note: delta !== 0 && (
        <span className="inline-flex items-center gap-1 text-xs font-semibold tracking-normal text-muted">
          <DeltaIcon className="size-3" aria-hidden />
          {t('weekDelta', { delta: delta > 0 ? `+${delta}` : String(delta) })}
        </span>
      ),
    },
    {
      label: t('alerts'),
      value: kpis.active_alerts,
      hint: t('alertsHint'),
    },
    {
      label: t('average'),
      value:
        kpis.average_credibility === null
          ? '—'
          : `${kpis.average_credibility}%`,
      hint: t('averageHint'),
    },
    {
      label: t('coverage'),
      value: `${kpis.average_evidence_coverage}%`,
      hint: t('coverageHint'),
    },
  ];

  return (
    <dl className="grid grid-cols-2 rounded-2xl border border-line bg-card shadow-sm xl:grid-cols-4">
      {stats.map(({ label, value, hint, note }) => (
        <div
          key={label}
          className="relative flex min-w-0 flex-col justify-between gap-1 border-line px-4 py-4 even:border-l nth-[n+3]:border-t sm:px-5 xl:nth-[3]:border-l xl:nth-[n+3]:border-t-0"
        >
          <dt className="flex items-start justify-between gap-2 text-sm font-medium text-muted">
            <span className="min-w-0 wrap-break-word hyphens-auto">
              {label}
            </span>
            <InfoHint label={label} text={hint} />
          </dt>
          <dd className="flex flex-wrap items-baseline gap-x-2.5 text-2xl font-bold tracking-tight text-ink">
            {value}
            {note}
          </dd>
        </div>
      ))}
    </dl>
  );
}
