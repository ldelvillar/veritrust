import type { ReactNode } from 'react';
import QuestionIcon from '@/assets/Question';
import Tooltip from '@/components/Tooltip';
import Bar from './Bar';
import {
  VERDICT_META,
  formatCoverage,
  getVerdictInfo,
  pluralize,
} from './format';
import type { ClaimType, ReportView } from './types';

// Meter under the verdict, a plain bar unless it brings its own.
function Meter({
  label,
  value,
  percent = 0,
  children,
}: {
  label: string;
  value: string;
  percent?: number;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm text-white/60">{label}</span>
      <strong className="text-base font-bold">{value}</strong>
      {children ?? (
        <Bar percent={percent} track="h-0.75 bg-white/14" fill="bg-white" />
      )}
    </div>
  );
}

// A claim only takes these verdicts, in this order.
const CLAIM_VERDICTS = ['real', 'fake', 'uncertain'] as const;

// The report's claims by verdict, one segment per verdict.
function ClaimsBar({ claims }: { claims: ClaimType[] }) {
  const items = CLAIM_VERDICTS.map(verdict => ({
    verdict,
    meta: VERDICT_META[verdict],
    count: claims.filter(claim => claim.verdict === verdict).length,
  })).filter(item => item.count > 0);

  return (
    <>
      <div
        className="flex h-0.75 gap-0.5"
        role="img"
        aria-label={items
          .map(item => `${item.count} ${item.meta.label}`)
          .join(', ')}
      >
        {items.map(item => (
          <span
            key={item.verdict}
            className={`h-full rounded-full ${item.meta.solid}`}
            style={{ flex: `${item.count} 1 0%` }}
          />
        ))}
      </div>
      <span
        className="flex flex-wrap gap-x-3 gap-y-1 text-2xs font-semibold text-white/65"
        aria-hidden
      >
        {items.map(item => (
          <span key={item.verdict} className="inline-flex items-center gap-1.5">
            <span className={`size-1.5 rounded-full ${item.meta.solid}`} />
            {item.count} {item.meta.label}
          </span>
        ))}
      </span>
    </>
  );
}

// Left-panel heading with its help tooltip.
function PanelHeader({
  title,
  help,
  children,
}: {
  title: string;
  help: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-xs font-bold tracking-[.06em] text-white/65 uppercase">
        {title}
      </h2>
      <Tooltip
        className="relative inline-flex print:hidden"
        ariaLabel={help}
        trigger={<QuestionIcon className="size-4.25" aria-hidden="true" />}
        buttonClassName="grid size-7 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        panelClassName="absolute top-full right-0 z-10 mt-2.25 w-65 rounded-xl bg-ink-deep px-3.5 py-3 text-left text-xs leading-normal font-medium text-surface-subtle shadow-[0_14px_34px_rgba(0,0,0,.32)] ring-1 ring-white/10 transition-opacity before:absolute before:right-3.25 before:bottom-full before:border-[7px] before:border-transparent before:border-b-ink-deep before:content-['']"
      >
        {children}
      </Tooltip>
    </div>
  );
}

// Why a mixed or uncertain report shows a claim count where the others show their score.
const NO_SCORE_REASON = {
  mixed:
    'Un contenido parcialmente falso no tiene puntuación de credibilidad: una media escondería qué parte es falsa.',
  uncertain:
    'Un contenido dudoso no tiene puntuación de credibilidad: la evidencia no permite confirmar todas sus afirmaciones.',
};

// Breakdown of an unscored report's claims, false ones first.
const COUNT_BREAKDOWN = [
  { verdict: 'fake', one: 'falsa', many: 'falsas' },
  { verdict: 'uncertain', one: 'sin confirmar', many: 'sin confirmar' },
  { verdict: 'real', one: 'verdadera', many: 'verdaderas' },
] as const;

type ClaimCounts = Record<ClaimType['verdict'], number>;

// The headline figure of an unscored report, a number with two lines of text or a word with one.
function claimCount(
  verdict: 'mixed' | 'uncertain',
  total: number,
  counts: ClaimCounts
): { figure: string; lines: string[] } {
  const ofTotal = `de ${pluralize(total, 'afirmación', 'afirmaciones')}`;
  if (verdict === 'mixed') {
    return {
      figure: String(counts.fake),
      lines: [ofTotal, counts.fake === 1 ? 'es falsa' : 'son falsas'],
    };
  }
  if (total === 1)
    return { figure: '1', lines: ['afirmación', 'sin confirmar'] };
  const unconfirmed = total - counts.real;
  if (unconfirmed === total) {
    return {
      figure: 'Ninguna',
      lines: [`de las ${total} afirmaciones se ha podido confirmar`],
    };
  }
  return { figure: String(unconfirmed), lines: [ofTotal, 'sin confirmar'] };
}

// Left panel of a mixed or uncertain report: its claim count, broken down by verdict.
function ClaimCountPanel({
  verdict,
  total,
  counts,
}: {
  verdict: 'mixed' | 'uncertain';
  total: number;
  counts: ClaimCounts;
}) {
  const lead = claimCount(verdict, total, counts);
  const word = lead.lines.length === 1;
  const breakdown = COUNT_BREAKDOWN.filter(item => counts[item.verdict] > 0);

  return (
    <>
      <PanelHeader
        title="Afirmaciones"
        help="Por qué este informe no tiene puntuación"
      >
        {NO_SCORE_REASON[verdict]}
      </PanelHeader>
      <p className={word ? '' : 'flex items-end gap-3'}>
        <b
          className={
            word
              ? 'block text-4xl leading-none font-black tracking-[-.04em] @3xl:text-5xl'
              : 'text-7xl leading-[.8] font-black tracking-[-.05em] @3xl:text-8xl'
          }
        >
          {lead.figure}
        </b>{' '}
        <span
          className={`text-base leading-tight font-semibold text-white/80 ${word ? 'mt-2 block' : ''}`}
        >
          {lead.lines.map((line, i) => (
            <span key={line}>
              {i > 0 && (
                <>
                  {' '}
                  <br />
                </>
              )}
              {line}
            </span>
          ))}
        </span>
      </p>
      <div>
        <div className="flex h-1 gap-1" aria-hidden>
          {breakdown.map(item => (
            <span
              key={item.verdict}
              className={`h-full rounded-full ${VERDICT_META[item.verdict].solid}`}
              style={{ flex: `${counts[item.verdict]} 1 0%` }}
            />
          ))}
        </div>
        <p className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-white/75">
          {breakdown.map((item, i) => (
            <span
              key={item.verdict}
              className="inline-flex items-center gap-1.5"
            >
              <span
                className={`size-1.5 rounded-full ${VERDICT_META[item.verdict].solid}`}
                aria-hidden
              />
              {i > 0 && <span className="sr-only">, </span>}
              {pluralize(counts[item.verdict], item.one, item.many)}
            </span>
          ))}
        </p>
      </div>
    </>
  );
}

// Left panel of a scored report, or of an unscored one without claims to count.
function ScorePanel({ score, solid }: { score: number | null; solid: string }) {
  return (
    <>
      <PanelHeader
        title="Credibilidad"
        help="Qué es la puntuación de credibilidad"
      >
        Puntuación de credibilidad (0-100): cuanto más alta, más probable es que
        el contenido sea veraz.
      </PanelHeader>
      <div
        className="flex items-baseline gap-2"
        role="img"
        aria-label={
          score === null
            ? 'Puntuación de credibilidad: sin puntuación suficiente'
            : `Puntuación de credibilidad: ${score} de 100`
        }
      >
        <b className="text-7xl leading-[.9] font-black tracking-[-.05em] @3xl:text-8xl">
          {score === null ? '?' : score}
        </b>
        <small className="shrink-0 text-lg font-semibold whitespace-nowrap text-white/55">
          {score === null ? 'Sin puntuación' : '/ 100'}
        </small>
      </div>
      <Bar percent={score ?? 0} track="h-1 bg-white/14" fill={solid} />
    </>
  );
}

export default function ResultBand({ result }: { result: ReportView }) {
  const score = result.credibility ?? null;
  const verdict = getVerdictInfo(result.verdict);
  const meta = VERDICT_META[result.verdict];
  const coverage = result.evidence_coverage ?? null;
  const claims = result.claims ?? [];
  const counts: ClaimCounts = { real: 0, fake: 0, uncertain: 0, mixed: 0 };
  for (const claim of claims) counts[claim.verdict] += 1;
  const unscored =
    (result.verdict === 'mixed' || result.verdict === 'uncertain') &&
    claims.length > 0
      ? result.verdict
      : null;
  const showClaimsMeter = !unscored && claims.length > 0;

  return (
    <section
      aria-label="Veredicto"
      className="@container print:break-inside-avoid"
    >
      <div
        className={`grid rounded-3xl bg-ink-deep text-white shadow-[0_18px_44px_rgba(10,43,46,.18)] ${unscored ? '@3xl:grid-cols-[300px_minmax(0,1fr)]' : '@3xl:grid-cols-[260px_minmax(0,1fr)]'}`}
      >
        <div className="flex flex-col justify-between gap-5 border-b border-white/10 p-6 @lg:px-8 @lg:py-7 @3xl:border-r @3xl:border-b-0">
          {unscored ? (
            <ClaimCountPanel
              verdict={unscored}
              total={claims.length}
              counts={counts}
            />
          ) : (
            <ScorePanel score={score} solid={meta.solid} />
          )}
        </div>

        <div className="flex flex-col gap-3 p-6 @lg:px-9 @lg:py-7">
          <span
            className={`inline-flex items-center gap-2 text-sm font-bold tracking-[.06em] uppercase ${meta.text}`}
          >
            <span
              className={`size-2.5 rounded-full ${meta.solid}`}
              aria-hidden="true"
            />
            {meta.label}
          </span>
          <h2 className="max-w-160 text-2xl leading-tight font-extrabold tracking-tight text-balance @lg:text-3xl">
            {result.headline ?? verdict.text}
          </h2>
          {unscored === 'uncertain' && counts.fake === 0 && (
            <p className="text-base leading-normal text-white/80">
              {claims.length === 1
                ? 'No se ha clasificado como falsa.'
                : 'Ninguna se ha clasificado como falsa.'}
            </p>
          )}
          {(coverage != null || showClaimsMeter) && (
            <div
              className={
                unscored
                  ? 'mt-auto max-w-60 pt-3'
                  : 'mt-2 grid gap-5 @lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @lg:gap-9'
              }
            >
              {coverage != null && (
                <Meter
                  label="Cobertura de evidencia"
                  value={formatCoverage(coverage)}
                  percent={Math.round(coverage * 100)}
                />
              )}
              {showClaimsMeter && (
                <Meter
                  label="Afirmaciones"
                  value={pluralize(claims.length, 'afirmación', 'afirmaciones')}
                >
                  <ClaimsBar claims={claims} />
                </Meter>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
