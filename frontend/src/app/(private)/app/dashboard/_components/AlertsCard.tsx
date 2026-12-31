import { useFormatter, useTranslations } from 'next-intl';
import Link from 'next/link';
import ArrowRightIcon from '@/assets/ArrowRight';
import { VERDICT_META } from '@/components/analysis-result/format';
import type { Verdict } from '@/components/analysis-result/types';
import { useViewerTimeZone } from '@/hooks/useViewerTimeZone';
import { historyPagePath } from '@/lib/historyQuery';
import DashboardCard from './DashboardCard';
import type { DashboardAlertItem } from './types';

const RING_RADIUS = 20;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const RING_STROKE: Record<Verdict, string> = {
  real: 'stroke-verdict-real',
  uncertain: 'stroke-verdict-uncertain',
  mixed: 'stroke-verdict-mixed',
  fake: 'stroke-verdict-fake',
};

function CredibilityRing({
  verdict,
  credibility,
}: Pick<DashboardAlertItem, 'verdict' | 'credibility'>) {
  return (
    <span className="relative grid size-10 shrink-0 place-items-center">
      <svg
        viewBox="0 0 48 48"
        fill="none"
        strokeWidth={4}
        className="absolute inset-0 size-full"
        aria-hidden
      >
        <circle cx={24} cy={24} r={RING_RADIUS} className="stroke-line" />
        {credibility !== null && (
          <circle
            cx={24}
            cy={24}
            r={RING_RADIUS}
            strokeLinecap="round"
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * (1 - credibility / 100)}
            transform="rotate(-90 24 24)"
            className={RING_STROKE[verdict]}
          />
        )}
      </svg>
      <span
        className={`text-xs font-bold tabular-nums ${VERDICT_META[verdict].ink}`}
      >
        {credibility ?? '—'}
      </span>
    </span>
  );
}

export default function AlertsCard({ items }: { items: DashboardAlertItem[] }) {
  const t = useTranslations('dashboard');
  const tVerdict = useTranslations('verdict');
  const format = useFormatter();
  const timeZone = useViewerTimeZone();

  if (items.length === 0) {
    return (
      <DashboardCard title={t('recentAlerts')}>
        <p className="px-5 pb-5 text-sm font-medium text-muted">
          {t('noAlerts')}
        </p>
      </DashboardCard>
    );
  }

  return (
    <DashboardCard title={t('recentAlerts')} className="overflow-hidden">
      <ul className="flex flex-1 flex-col border-t border-line">
        {items.map(({ id, title, verdict, credibility, created_at }) => (
          <li key={id} className="flex flex-1 border-b border-line xl:max-h-24">
            <Link
              href={`/app/analisis/${id}`}
              className="flex min-w-0 flex-1 items-center gap-4 px-4 py-3 transition-colors duration-150 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-5 sm:py-2.5"
            >
              <CredibilityRing verdict={verdict} credibility={credibility} />
              <span className="grid min-w-0 flex-1 grid-cols-[auto_1fr] items-center gap-x-2.5 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-4 sm:gap-y-0.5">
                <span className="col-span-2 line-clamp-2 text-base leading-snug font-semibold text-ink sm:col-span-1 sm:line-clamp-1">
                  {title}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap sm:col-start-2 sm:row-span-2 sm:row-start-1 ${VERDICT_META[verdict].pill}`}
                >
                  <span
                    className="size-1.75 rounded-full bg-current"
                    aria-hidden
                  />
                  {tVerdict(verdict)}
                </span>
                <span className="text-xs font-medium text-muted sm:col-start-1 sm:row-start-2">
                  {format.dateTime(new Date(created_at), {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZone,
                  })}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="-mt-px flex flex-wrap gap-x-6 gap-y-2 border-t border-line px-5 py-3.5">
        {(['fake', 'mixed'] as const).map(verdict => (
          <Link
            key={verdict}
            href={historyPagePath({ verdict })}
            className="inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {t(verdict === 'fake' ? 'seeFake' : 'seeMixed')}
            <ArrowRightIcon className="size-4" aria-hidden />
          </Link>
        ))}
      </div>
    </DashboardCard>
  );
}
