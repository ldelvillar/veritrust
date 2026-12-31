'use client';

import { useTranslations } from 'next-intl';

export type DashboardRange = '7d' | '14d' | '30d' | '90d';

export const RANGE_DAYS: Record<DashboardRange, number> = {
  '7d': 7,
  '14d': 14,
  '30d': 30,
  '90d': 90,
};

const RANGES = Object.keys(RANGE_DAYS) as DashboardRange[];

export default function RangeSelector({
  value,
  onChange,
}: {
  value: DashboardRange;
  onChange: (range: DashboardRange) => void;
}) {
  const t = useTranslations('dashboard');

  return (
    <div
      role="radiogroup"
      aria-label={t('dateRange')}
      className="flex w-full gap-1 rounded-xl border border-line bg-surface p-1 sm:w-auto"
    >
      {RANGES.map(range => (
        <label
          key={range}
          className="relative flex-1 cursor-pointer rounded-lg px-1.5 py-1.5 text-center text-sm font-semibold whitespace-nowrap text-muted transition-colors duration-150 hover:text-ink has-checked:bg-card has-checked:text-ink has-checked:shadow-sm has-checked:ring-1 has-checked:ring-line-strong has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary sm:px-3"
        >
          <input
            type="radio"
            name="dashboard-range"
            value={range}
            checked={value === range}
            onChange={() => onChange(range)}
            className="sr-only"
          />
          {t('rangeShort', { days: RANGE_DAYS[range] })}
        </label>
      ))}
    </div>
  );
}
