import { useTranslations } from 'next-intl';
import { VERDICT_META } from './format';
import type { Verdict } from './types';

const RADIUS = 20;
const LENGTH = 2 * Math.PI * RADIUS;

// Credibility as a ring coloured by the Verdict, or a dash when the Analysis has none.
export default function CredibilityRing({
  verdict,
  score,
}: {
  verdict: Verdict;
  score: number | null;
}) {
  const t = useTranslations('history');
  return (
    <span
      className="relative grid size-10 shrink-0 place-items-center"
      {...(score === null
        ? { 'aria-hidden': true }
        : { role: 'img', 'aria-label': t('credibility', { score }) })}
    >
      <svg
        viewBox="0 0 48 48"
        className="absolute inset-0 size-full"
        fill="none"
        strokeWidth={4}
        aria-hidden
      >
        <circle cx={24} cy={24} r={RADIUS} className="stroke-line" />
        {score !== null && (
          <circle
            cx={24}
            cy={24}
            r={RADIUS}
            strokeLinecap="round"
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH * (1 - score / 100)}
            transform="rotate(-90 24 24)"
            className={VERDICT_META[verdict].stroke}
          />
        )}
      </svg>
      <span
        className={`text-xs font-bold tabular-nums ${VERDICT_META[verdict].ink}`}
      >
        {score ?? '—'}
      </span>
    </span>
  );
}
