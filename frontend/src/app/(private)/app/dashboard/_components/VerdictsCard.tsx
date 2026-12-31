import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { VERDICT_META } from '@/components/analysis-result/format';
import type { Verdict } from '@/components/analysis-result/types';
import { historyPagePath } from '@/lib/historyQuery';
import DashboardCard from './DashboardCard';
import type { DashboardPayload } from './types';

const VERDICTS: Verdict[] = ['real', 'uncertain', 'mixed', 'fake'];

export default function VerdictsCard({
  distribution,
}: {
  distribution: DashboardPayload['verdict_distribution'];
}) {
  const t = useTranslations('dashboard');
  const tPlural = useTranslations('verdictPlural');
  const total = VERDICTS.reduce((sum, v) => sum + distribution[v], 0) || 1;

  return (
    <DashboardCard title={t('verdicts')}>
      <div className="px-5 pb-3">
        <div
          className="mb-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full"
          aria-hidden
        >
          {VERDICTS.filter(verdict => distribution[verdict] > 0).map(
            verdict => (
              <span
                key={verdict}
                className={VERDICT_META[verdict].solid}
                style={{ flexGrow: distribution[verdict] }}
              />
            )
          )}
        </div>
        <ul className="divide-y divide-line">
          {VERDICTS.map(verdict => (
            <li key={verdict}>
              <Link
                href={historyPagePath({ verdict })}
                className="flex items-center gap-2.5 py-2.5 text-sm font-semibold text-body transition-colors duration-150 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span
                  className={`size-2 shrink-0 rounded-full ${VERDICT_META[verdict].solid}`}
                  aria-hidden
                />
                <span className="flex-1">{tPlural(verdict)}</span>
                <span className="font-bold text-ink tabular-nums">
                  {distribution[verdict]}
                </span>
                <span className="w-10 text-right font-medium text-muted tabular-nums">
                  {Math.round((distribution[verdict] / total) * 100)}%
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </DashboardCard>
  );
}
