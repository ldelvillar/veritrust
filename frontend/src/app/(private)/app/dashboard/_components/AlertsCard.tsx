import { useFormatter, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useViewerTimeZone } from '@/hooks/useViewerTimeZone';
import ArrowRightIcon from '@/assets/ArrowRight';
import { historyPagePath } from '@/lib/historyQuery';
import type { DashboardAlertItem } from './types';

// Alerts arrive filtered by the backend to 'fake' or 'mixed', and each is rendered with its Verdict.
const ALERT_STYLES = {
  fake: {
    card: {
      background: 'var(--color-verdict-fake-soft)',
      borderColor: 'var(--color-verdict-fake-soft)',
    },
    score:
      'linear-gradient(150deg,var(--color-verdict-fake-g1),var(--color-verdict-fake-g2))',
    verdict: {
      color: 'var(--color-verdict-fake-ink)',
      background: 'var(--color-verdict-fake-soft)',
    },
  },
  mixed: {
    card: {
      background: 'var(--color-verdict-mixed-soft)',
      borderColor: 'var(--color-verdict-mixed-soft)',
    },
    score:
      'linear-gradient(150deg,var(--color-verdict-mixed-g1),var(--color-verdict-mixed-g2))',
    verdict: {
      color: 'var(--color-verdict-mixed-ink)',
      background: 'var(--color-verdict-mixed-soft)',
    },
  },
};

export default function AlertsCard({
  items,
  total,
}: {
  items: DashboardAlertItem[];
  total: number;
}) {
  const t = useTranslations('dashboard');
  const tVerdict = useTranslations('verdict');
  const format = useFormatter();
  const timeZone = useViewerTimeZone();

  return (
    <section className="flex flex-col rounded-2xl border border-line bg-card p-6 shadow-[0_1px_2px_rgba(18,33,31,.05),0_10px_30px_rgba(18,33,31,.06)]">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg leading-tight font-bold tracking-[-0.015em] text-ink">
            {t('recentAlerts')}
          </h2>
          <p className="mt-1 text-sm leading-snug text-muted">
            {t('recentAlertsText')}
          </p>
        </div>
        {total > 0 && (
          <span className="shrink-0 rounded-full border border-primary-soft-strong bg-surface px-2.75 py-1.5 text-xs font-bold text-accent">
            {t('alertCount', { count: total })}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-sm font-medium text-muted">{t('noAlerts')}</p>
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {items.map(item => {
              const verdict = item.verdict === 'mixed' ? 'mixed' : 'fake';
              const style = ALERT_STYLES[verdict];
              const date = format.dateTime(new Date(item.created_at), {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
                timeZone,
              });
              return (
                <Link
                  key={item.id}
                  href={`/app/analisis/${item.id}`}
                  className="group flex items-start gap-3.5 rounded-xl border p-4.25 transition-all duration-150 hover:shadow-sm"
                  style={style.card}
                >
                  <div
                    className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl text-white"
                    style={{ background: style.score }}
                  >
                    <span className="text-lg leading-none font-bold">
                      {item.credibility ?? '—'}
                    </span>
                    {item.credibility !== null && (
                      <span className="mt-0.5 text-xs font-semibold opacity-85">
                        /100
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm leading-[1.45] font-bold text-ink">
                      {item.title}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2.5">
                      <span
                        className="rounded-md px-2.25 py-0.75 text-xs font-bold tracking-[.05em] uppercase"
                        style={style.verdict}
                      >
                        {tVerdict(verdict)}
                      </span>
                      <span className="text-xs font-semibold text-muted">
                        {date}
                      </span>
                    </div>
                  </div>

                  <div className="grid size-8.5 shrink-0 place-items-center self-center rounded-lg border border-line bg-card text-faint transition-transform duration-150 group-hover:translate-x-0.5">
                    <ArrowRightIcon className="size-4" strokeWidth={2.1} />
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link
              href={historyPagePath({ verdict: 'fake' })}
              className="inline-flex items-center gap-2 text-sm font-semibold text-accent"
            >
              {t('seeFake')}{' '}
              <ArrowRightIcon className="size-4" strokeWidth={2.1} />
            </Link>
            <Link
              href={historyPagePath({ verdict: 'mixed' })}
              className="inline-flex items-center gap-2 text-sm font-semibold text-accent"
            >
              {t('seeMixed')}{' '}
              <ArrowRightIcon className="size-4" strokeWidth={2.1} />
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
