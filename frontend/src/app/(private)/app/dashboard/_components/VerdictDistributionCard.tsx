import { useTranslations } from 'next-intl';
import { VERDICT_META } from '@/components/analysis-result/format';
import type { Verdict } from '@/components/analysis-result/types';
import type { DashboardPayload } from './types';

const VERDICTS: Verdict[] = ['real', 'uncertain', 'mixed', 'fake'];

export default function VerdictDistributionCard({
  distribution,
}: {
  distribution: DashboardPayload['verdict_distribution'];
}) {
  const t = useTranslations('dashboard');
  const tPlural = useTranslations('verdictPlural');
  const total =
    distribution.real +
    distribution.uncertain +
    distribution.mixed +
    distribution.fake;
  const safeTotal = total || 1;

  return (
    <section className="flex flex-col rounded-2xl border border-line bg-card p-6 shadow-[0_1px_2px_rgba(18,33,31,.05),0_10px_30px_rgba(18,33,31,.06)]">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg leading-tight font-bold tracking-[-0.015em] text-ink">
            {t('verdicts')}
          </h2>
          <p className="mt-1 text-sm leading-snug text-muted">
            {t('verdictsText')}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-primary-soft-strong bg-surface px-2.75 py-1.5 text-xs font-bold text-accent">
          {t('analysisCount', { count: total })}
        </span>
      </div>

      <div
        className="mb-5 flex h-3.5 gap-0.5 overflow-hidden rounded-full"
        style={{ background: 'var(--color-surface)' }}
      >
        {VERDICTS.map(verdict => {
          const count = distribution[verdict];
          if (count === 0) return null;
          return (
            <div
              key={verdict}
              className={VERDICT_META[verdict].solid}
              style={{ flex: count }}
            />
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {VERDICTS.map(verdict => {
          const count = distribution[verdict];
          const pct = Math.round((count / safeTotal) * 100);
          return (
            <div
              key={verdict}
              className="rounded-xl border border-line bg-surface-subtle/60 p-3.5"
            >
              <div className="flex items-center gap-2">
                <span
                  className={`size-2.75 shrink-0 rounded-sm ${VERDICT_META[verdict].solid}`}
                />
                <span className="text-sm font-bold text-muted">
                  {tPlural(verdict)}
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-2xl leading-none font-bold tracking-tight text-ink">
                  {count}
                </span>
                <span className="text-xs font-semibold text-faint">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
