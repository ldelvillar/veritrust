import { useFormatter, useTranslations } from 'next-intl';

interface TrendPoint {
  date: string;
  total: number;
  average_credibility: number | null;
}

export default function TrendChart({ data }: { data: TrendPoint[] }) {
  const t = useTranslations('dashboard');
  const format = useFormatter();
  const W = 720,
    H = 270,
    padL = 16,
    padR = 16,
    padT = 22,
    padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxN = Math.max(1, ...data.map(point => point.total));
  const niceMax = Math.ceil(maxN / 4) * 4;
  const slot = plotW / (data.length || 1);
  const barW = slot * 0.4;
  const grid = [0, 0.25, 0.5, 0.75, 1];
  // Long ranges (30/90 d) have too many daily bars to label each one.
  const labelStep = Math.max(1, Math.ceil(data.length / 12));

  // A day without Credibility breaks the line instead of sinking it to 0.
  const linePts = data.flatMap((point, i) =>
    point.average_credibility === null
      ? []
      : [
          {
            x: padL + i * slot + slot / 2,
            y: padT + (1 - point.average_credibility / 100) * plotH,
            move: i === 0 || data[i - 1].average_credibility === null,
          },
        ]
  );
  const lineD = linePts
    .map(q => `${q.move ? 'M' : 'L'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`)
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={t('trendLabel')}
      className="w-full overflow-visible"
      style={{ display: 'block', height: 'auto' }}
    >
      <defs>
        <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--color-accent)" />
          <stop offset="1" stopColor="var(--color-primary)" />
        </linearGradient>
      </defs>

      {grid.map((g, i) => {
        const y = padT + g * plotH;
        return (
          <g key={i}>
            <line
              x1={padL}
              y1={y.toFixed(1)}
              x2={W - padR}
              y2={y.toFixed(1)}
              stroke="var(--color-line)"
              strokeWidth={1}
              strokeDasharray={i === grid.length - 1 ? '0' : '3 4'}
            />
            <text
              x={padL}
              y={(y - 5).toFixed(1)}
              fill="var(--color-faint)"
              fontFamily="Mulish,system-ui,sans-serif"
              fontSize={11}
              fontWeight={600}
            >
              {Math.round(niceMax * (1 - g))}
            </text>
          </g>
        );
      })}

      {data.map((point, i) => {
        const h = (point.total / niceMax) * plotH;
        const x = padL + i * slot + slot / 2 - barW / 2;
        const y = padT + plotH - h;
        const label = format.dateTime(new Date(point.date), {
          day: 'numeric',
          month: 'numeric',
        });
        const showLabel = i % labelStep === 0 || i === data.length - 1;
        return (
          <g
            key={point.date}
            className="cursor-pointer"
            style={{ transition: '.16s' }}
          >
            <rect
              x={x.toFixed(1)}
              y={y.toFixed(1)}
              width={barW.toFixed(1)}
              height={Math.max(h, 1).toFixed(1)}
              rx={5}
              fill="url(#barGrad)"
            />
            {showLabel && (
              <text
                x={(x + barW / 2).toFixed(1)}
                y={H - 12}
                fill="var(--color-faint)"
                fontFamily="Mulish,system-ui,sans-serif"
                fontSize={11}
                fontWeight={600}
                textAnchor="middle"
              >
                {label}
              </text>
            )}
          </g>
        );
      })}

      {data.length > 1 && (
        <>
          <path
            d={lineD}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {linePts.map((q, i) => (
            <circle
              key={i}
              cx={q.x.toFixed(1)}
              cy={q.y.toFixed(1)}
              r={3.4}
              fill="var(--color-card)"
              stroke="var(--color-primary)"
              strokeWidth={2.4}
            />
          ))}
        </>
      )}
    </svg>
  );
}
