import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { DashboardPayload } from './types';

type TrendPoint = DashboardPayload['trend'][number];

const MAX_INTERVALS = 4;

// Round count ticks from 0 that reach the busiest day in at most four steps.
function countTicks(max: number): number[] {
  let step = 1;
  for (let power = 1; step * MAX_INTERVALS < max; power *= 10) {
    step =
      [1, 2, 5, 10].map(n => n * power).find(s => s * MAX_INTERVALS >= max) ??
      10 * power;
  }
  const count = Math.max(1, Math.ceil(max / step));
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

function useDayLabel() {
  const format = useFormatter();
  // Trend dates are UTC calendar days, so another zone could show the day before.
  return (date: string) =>
    format.dateTime(new Date(date), {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });
}

// Laid out in CSS rather than a scaled SVG, so labels keep their size at any width.
function Plot({
  title,
  data,
  ticks,
  unit = '',
  describe,
  children,
}: {
  title: string;
  data: TrendPoint[];
  ticks: number[];
  unit?: string;
  describe: (point: TrendPoint) => string;
  children: ReactNode;
}) {
  const dayLabel = useDayLabel();
  const max = ticks[ticks.length - 1];
  const last = data.length - 1;
  // Labels sit at the start, the middle and the end, so they never meet on a narrow plot.
  const step = Math.max(1, Math.floor(last / 2));

  return (
    <div className="min-w-0">
      <h3 className="mb-5 text-sm font-semibold text-body">{title}</h3>
      <div
        role="img"
        aria-label={`${title}. ${data
          .filter(point => point.total > 0)
          .map(point => `${dayLabel(point.date)}: ${describe(point)}`)
          .join('; ')}`}
        className="flex gap-3 text-xs font-medium text-faint tabular-nums"
      >
        <div className="relative h-40 w-9 shrink-0">
          {ticks.map(tick => (
            <span
              key={tick}
              className="absolute right-0 translate-y-1/2 leading-none"
              style={{ bottom: `${(tick / max) * 100}%` }}
            >
              {tick}
              {unit}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-40">
            {ticks.map(tick => (
              <span
                key={tick}
                className={`absolute inset-x-0 border-t ${tick === 0 ? 'border-line-strong' : 'border-line'}`}
                style={{ bottom: `${(tick / max) * 100}%` }}
              />
            ))}
            {children}
            <div className="absolute inset-0 flex">
              {data.map(point => (
                <span
                  key={point.date}
                  className="flex-1"
                  title={`${dayLabel(point.date)}: ${describe(point)}`}
                />
              ))}
            </div>
          </div>
          <div className="relative mt-2 h-4 whitespace-nowrap">
            {data.map((point, i) => {
              if ((last - i) % step !== 0) return null;
              const edge =
                i === last
                  ? 'right-0'
                  : i < step
                    ? 'left-0'
                    : '-translate-x-1/2';
              return (
                <span
                  key={point.date}
                  className={`absolute ${edge}`}
                  style={
                    i === last || i < step
                      ? undefined
                      : { left: `${((i + 0.5) / data.length) * 100}%` }
                  }
                >
                  {dayLabel(point.date)}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function VolumeChart({ data }: { data: TrendPoint[] }) {
  const t = useTranslations('dashboard');
  const ticks = countTicks(Math.max(...data.map(point => point.total)));
  const max = ticks[ticks.length - 1];

  return (
    <Plot
      title={t('trendVolume')}
      data={data}
      ticks={ticks}
      describe={point => t('analysisCount', { count: point.total })}
    >
      <div className="absolute inset-0 flex items-end">
        {data.map(point => (
          <span
            key={point.date}
            className="flex h-full flex-1 items-end justify-center"
          >
            <span
              className="w-3/5 max-w-6 rounded-t-sm bg-primary"
              style={{ height: `${(point.total / max) * 100}%` }}
            />
          </span>
        ))}
      </div>
    </Plot>
  );
}

export function CredibilityChart({ data }: { data: TrendPoint[] }) {
  const t = useTranslations('dashboard');
  const scored = data.flatMap(({ average_credibility }, i) =>
    average_credibility === null
      ? []
      : [
          {
            i,
            x: ((i + 0.5) / data.length) * 100,
            y: average_credibility,
            // A day without Credibility breaks the line instead of sinking it to 0.
            starts: i === 0 || data[i - 1].average_credibility === null,
            ends:
              i === data.length - 1 || data[i + 1].average_credibility === null,
          },
        ]
  );
  const latest = scored[scored.length - 1];
  const line = scored
    .map(({ x, y, starts }) => `${starts ? 'M' : 'L'}${x} ${100 - y}`)
    .join('');

  return (
    <Plot
      title={t('average')}
      data={data}
      ticks={[0, 50, 100]}
      unit="%"
      describe={point =>
        point.average_credibility === null
          ? '—'
          : `${Math.round(point.average_credibility)}%`
      }
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
        aria-hidden
      >
        <path
          d={line}
          fill="none"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          className="stroke-primary"
        />
      </svg>
      {/* A lone day has no line to show it, so it gets a dot, as the latest one does. */}
      {scored
        .filter(point => point === latest || (point.starts && point.ends))
        .map(({ i, x, y }) => (
          <span
            key={i}
            data-testid="credibility-dot"
            className="absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
            style={{ left: `${x}%`, bottom: `${y}%` }}
          />
        ))}
      {latest && (
        <span
          className="absolute mb-2 -translate-x-1/2 rounded-sm bg-card px-1 py-0.5 leading-none font-bold text-ink"
          style={{ left: `${latest.x}%`, bottom: `${latest.y}%` }}
        >
          {Math.round(latest.y)}%
        </span>
      )}
    </Plot>
  );
}
