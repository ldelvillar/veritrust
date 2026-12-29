import { useTranslations } from 'next-intl';
import type { components } from '@/types/api';
import type { DashboardPayload } from './types';

const SOURCE_COLOR: Record<components['schemas']['SourceType'], string> = {
  text: 'var(--color-primary)',
  url: 'var(--color-accent)',
  file: 'var(--color-primary-strong)',
};

export default function SourcesCard({
  items,
  averageCredibility,
}: {
  items: DashboardPayload['source_breakdown'];
  averageCredibility: DashboardPayload['kpis']['average_credibility'];
}) {
  const t = useTranslations('dashboard');
  const tType = useTranslations('analysis.type');
  const total = items.reduce((a, s) => a + s.total, 0) || 1;

  return (
    <section className="flex flex-col rounded-2xl border border-line bg-card p-6 shadow-[0_1px_2px_rgba(18,33,31,.05),0_10px_30px_rgba(18,33,31,.06)]">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg leading-tight font-bold tracking-[-0.015em] text-ink">
            {t('sources')}
          </h2>
          <p className="mt-1 text-sm leading-snug text-muted">
            {t('sourcesText')}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-primary-soft-strong bg-surface px-2.75 py-1.5 text-xs font-bold text-accent">
          {t('analysisCount', { count: total })}
        </span>
      </div>

      <div className="mb-5 flex h-3.5 gap-0.5 overflow-hidden rounded-full">
        {items.map(s => {
          const color = SOURCE_COLOR[s.source_type];
          return (
            <div
              key={s.source_type}
              style={{ flex: s.total, background: color }}
            />
          );
        })}
      </div>

      <div className="flex flex-col">
        {items.map(s => {
          const color = SOURCE_COLOR[s.source_type];
          return (
            <div
              key={s.source_type}
              className="flex items-center gap-3.5 border-t border-line py-3 first:border-t-0"
            >
              <span
                className="size-2.75 shrink-0 rounded-sm"
                style={{ background: color }}
              />
              <span className="shrink-0 text-sm font-bold text-ink">
                {tType(s.source_type)}
              </span>
              <div
                className="h-2 flex-1 overflow-hidden rounded-full"
                style={{ background: 'var(--color-surface)' }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${(s.total / total) * 100}%`,
                    background: color,
                  }}
                />
              </div>
              <span className="w-7 shrink-0 text-right text-sm font-bold text-ink">
                {s.total}
              </span>
            </div>
          );
        })}
      </div>

      {items.length > 0 && (
        <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
          <span className="text-xs font-semibold text-muted">
            {t('average')}
          </span>
          <span className="text-sm font-bold text-ink">
            {averageCredibility === null
              ? '—'
              : `${Math.round(averageCredibility)}%`}
          </span>
        </div>
      )}
    </section>
  );
}
