import { useTranslations } from 'next-intl';
import { startTransition, useEffect, useOptimistic, useRef } from 'react';
import { VERDICT_META } from '@/components/analysis-result/format';
import type { HistoryPayload, VerdictFilter } from '@/lib/historyQuery';

type VerdictCounts = HistoryPayload['verdict_counts'];

const VERDICTS: VerdictFilter[] = ['all', 'real', 'uncertain', 'mixed', 'fake'];

interface VerdictFilterBarProps {
  value: VerdictFilter;
  counts: VerdictCounts | null;
  onChange: (verdict: VerdictFilter) => void;
  disabled?: boolean;
}

// Verdict filter with the count of each option, in one row that scrolls sideways when it does not fit.
export default function VerdictFilterBar({
  value,
  counts,
  onChange,
  disabled = false,
}: VerdictFilterBarProps) {
  const t = useTranslations('verdictPlural');
  const tHistory = useTranslations('history');
  // The filter lives in the URL, so the picked option shows at once and not after the navigation.
  const [shown, setShown] = useOptimistic(value);
  const trackRef = useRef<HTMLDivElement>(null);

  // A Verdict filtered from the URL can start out of sight in a narrow window.
  useEffect(() => {
    const track = trackRef.current;
    const selected = track?.querySelector('input:checked')?.parentElement;
    if (!track || !selected) return;
    const box = track.getBoundingClientRect();
    const option = selected.getBoundingClientRect();
    if (option.left < box.left) track.scrollLeft += option.left - box.left;
    else if (option.right > box.right)
      track.scrollLeft += option.right - box.right;
  }, [shown]);

  return (
    <div className="mb-3 overflow-hidden rounded-xl border border-line bg-surface">
      <div
        ref={trackRef}
        role="radiogroup"
        aria-label={tHistory('filterVerdict')}
        className="flex [scrollbar-width:none] gap-1 overflow-x-auto p-1"
      >
        {VERDICTS.map(verdict => (
          <label
            key={verdict}
            className={`relative flex flex-1 items-center justify-center gap-2 rounded-lg px-4.5 py-1.5 text-sm font-semibold whitespace-nowrap text-muted transition-colors duration-150 has-checked:bg-card has-checked:text-ink has-checked:shadow-sm has-checked:ring-1 has-checked:ring-line-strong has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary lg:px-3 ${
              disabled ? 'opacity-50' : 'cursor-pointer hover:text-ink'
            }`}
          >
            <input
              type="radio"
              name="history-verdict"
              value={verdict}
              checked={shown === verdict}
              disabled={disabled}
              onChange={() =>
                startTransition(() => {
                  setShown(verdict);
                  onChange(verdict);
                })
              }
              className="absolute inset-0 cursor-pointer appearance-none rounded-lg outline-none disabled:cursor-not-allowed"
            />
            {verdict !== 'all' && (
              <span
                className={`size-2 shrink-0 rounded-full ${VERDICT_META[verdict].solid}`}
                aria-hidden
              />
            )}
            {t(verdict)}{' '}
            <span className="font-medium text-muted tabular-nums">
              {counts ? counts[verdict === 'all' ? 'total' : verdict] : '–'}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
