import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import QuestionIcon from '@/assets/Question';
import Tooltip from '@/components/Tooltip';
import Bar from './Bar';
import { VERDICT_META, formatCoverage } from './format';
import type { Translator } from '@/i18n/translator';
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
  const tVerdict = useTranslations('verdict');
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
          .map(item => `${item.count} ${tVerdict(item.verdict)}`)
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
        className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-white/65"
        aria-hidden
      >
        {items.map(item => (
          <span key={item.verdict} className="inline-flex items-center gap-1.5">
            <span className={`size-1.5 rounded-full ${item.meta.solid}`} />
            {item.count} {tVerdict(item.verdict)}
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
        buttonClassName="grid size-7 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        panelClassName="absolute top-full right-0 z-10 mt-2.25 w-65 rounded-xl bg-ink-deep px-3.5 py-3 text-left text-xs leading-normal font-medium text-white shadow-[0_14px_34px_rgba(0,0,0,.32)] ring-1 ring-white/10 transition-opacity before:absolute before:right-3.25 before:bottom-full before:border-[7px] before:border-transparent before:border-b-ink-deep before:content-['']"
      >
        {children}
      </Tooltip>
    </div>
  );
}

// Breakdown of an unscored report's claims, false ones first.
const COUNT_BREAKDOWN = [
  { verdict: 'fake', text: 'countFake' },
  { verdict: 'uncertain', text: 'countUncertain' },
  { verdict: 'real', text: 'countReal' },
] as const;

type ClaimCounts = Record<ClaimType['verdict'], number>;

// The headline figure of an unscored report, a number with two lines of text or a word with one.
function claimCount(
  verdict: 'mixed' | 'uncertain',
  total: number,
  counts: ClaimCounts,
  t: Translator<'report.band'>
): { figure: string; lines: string[] } {
  const ofTotal = t('ofTotal', { count: total });
  if (verdict === 'mixed') {
    return {
      figure: String(counts.fake),
      lines: [ofTotal, t('areFalse', { count: counts.fake })],
    };
  }
  if (total === 1)
    return {
      figure: '1',
      lines: [t('oneClaim'), t('unconfirmed', { count: 1 })],
    };
  const unconfirmed = total - counts.real;
  if (unconfirmed === total) {
    return {
      figure: t('none'),
      lines: [t('noneConfirmed', { count: total })],
    };
  }
  return {
    figure: String(unconfirmed),
    lines: [ofTotal, t('unconfirmed', { count: unconfirmed })],
  };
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
  const t = useTranslations('report.band');
  const lead = claimCount(verdict, total, counts, t);
  const word = lead.lines.length === 1;
  const breakdown = COUNT_BREAKDOWN.filter(item => counts[item.verdict] > 0);

  return (
    <>
      <PanelHeader title={t('claims')} help={t('noScoreHelp')}>
        {t(`noScore.${verdict}`)}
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
              {t(item.text, { count: counts[item.verdict] })}
            </span>
          ))}
        </p>
      </div>
    </>
  );
}

// Left panel of a scored report, or of an unscored one without claims to count.
function ScorePanel({ score, solid }: { score: number | null; solid: string }) {
  const t = useTranslations('report.band');
  return (
    <>
      <PanelHeader title={t('credibility')} help={t('scoreHelp')}>
        {t('scoreText')}
      </PanelHeader>
      <div
        className="flex items-baseline gap-2"
        role="img"
        aria-label={
          score === null ? t('noScoreLabel') : t('scoreLabel', { score })
        }
      >
        <b className="text-7xl leading-[.9] font-black tracking-[-.05em] @3xl:text-8xl">
          {score === null ? '?' : score}
        </b>
        <small className="shrink-0 text-lg font-semibold whitespace-nowrap text-white/55">
          {score === null ? t('noScoreShort') : '/ 100'}
        </small>
      </div>
      <Bar percent={score ?? 0} track="h-1 bg-white/14" fill={solid} />
    </>
  );
}

export default function ResultBand({ result }: { result: ReportView }) {
  const t = useTranslations('report');
  const tVerdict = useTranslations('verdict');
  const score = result.credibility ?? null;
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
      aria-label={t('band.label')}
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
            className={`inline-flex items-center gap-2 text-sm font-bold tracking-[.06em] uppercase ${meta.onDark}`}
          >
            <span
              className={`size-2.5 rounded-full ${meta.solid}`}
              aria-hidden="true"
            />
            {tVerdict(result.verdict)}
          </span>
          <h2 className="max-w-160 text-2xl leading-tight font-extrabold tracking-tight text-balance @lg:text-3xl">
            {result.headline ? (
              <span lang="es">{result.headline}</span>
            ) : (
              t(`content.${result.verdict}`)
            )}
          </h2>
          {unscored === 'uncertain' && counts.fake === 0 && (
            <p className="text-base leading-normal text-white/80">
              {t('band.noneFalse', { count: claims.length })}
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
                  label={t('band.coverage')}
                  value={formatCoverage(coverage)}
                  percent={Math.round(coverage * 100)}
                />
              )}
              {showClaimsMeter && (
                <Meter
                  label={t('band.claims')}
                  value={t('band.claimCount', { count: claims.length })}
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
