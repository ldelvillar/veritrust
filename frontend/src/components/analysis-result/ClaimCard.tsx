import { useTranslations } from 'next-intl';
import DocumentIcon from '@/assets/Document';
import QuestionIcon from '@/assets/Question';
import { stanceForClaim, type NumberedSource } from '@/lib/evidence';
import Cite from './Cite';
import CopyClaimButton from './CopyClaimButton';
import JumpLink, { claimCardId, claimTextId } from './JumpLink';
import SourceRow from './SourceRow';
import { claimCopyText, countLabels, summarizeClaim } from './claimEvidence';
import { VERDICT_META, getStanceInfo } from './format';
import type { ClaimType } from './types';

export default function ClaimCard({
  claim,
  claimIndex,
  sources,
  sourcesKnown,
  inText,
}: {
  claim: ClaimType;
  claimIndex: number;
  sources: NumberedSource[];
  // Whether the report comes from a search for Sources, so a claim without them can say so.
  sourcesKnown: boolean;
  // Whether the claim's excerpt is marked in «Texto analizado», so the card can link back to it.
  inText: boolean;
}) {
  const t = useTranslations('report');
  const tVerdict = useTranslations('verdict');
  const meta = VERDICT_META[claim.verdict];
  const summary = summarizeClaim(claim, claimIndex, sources, sourcesKnown);
  const { countItems, doubt } = summary;
  const labels = countLabels(countItems, t);
  const hasBody = Boolean(doubt) || Boolean(claim.why) || sources.length > 0;

  return (
    <article
      id={claimCardId(claimIndex)}
      tabIndex={-1}
      className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-card shadow-sm focus:outline-none print:break-inside-avoid print:overflow-visible print:shadow-none"
    >
      <header
        className={`flex gap-4 bg-surface-subtle px-6 py-5 print:break-inside-avoid print:break-after-avoid ${hasBody ? 'border-b border-line print:rounded-t-2xl' : 'print:rounded-2xl'}`}
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink-deep text-sm font-bold text-white">
          {claimIndex + 1}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-snug font-semibold text-ink">
            {claim.text}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-bold tracking-wide uppercase ${meta.pill}`}
            >
              <span
                className={`size-1.5 rounded-full ${meta.solid}`}
                aria-hidden
              />
              {tVerdict(claim.verdict)}
            </span>
            {countItems.length > 0 ? (
              <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-body">
                {countItems.map((item, i) => (
                  <span
                    key={item.key}
                    className="inline-flex items-center gap-1.5"
                  >
                    <span
                      className={`size-2 rounded-full ${getStanceInfo(item.key)?.dot ?? 'bg-line-strong'}`}
                      aria-hidden
                    />
                    {i > 0 && <span className="sr-only">, </span>}
                    {labels[i]}
                  </span>
                ))}
              </span>
            ) : (
              sourcesKnown && (
                <span className="text-xs font-semibold text-muted">
                  {t('noSources')}
                </span>
              )
            )}
            <span className="flex flex-wrap items-center gap-3 sm:ml-auto">
              {inText && (
                <JumpLink
                  to={claimTextId(claimIndex)}
                  className="inline-flex items-center gap-1 rounded-sm text-xs font-bold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary print:hidden"
                >
                  <DocumentIcon className="size-3.5" aria-hidden />
                  {t('seeInText')}
                </JumpLink>
              )}
              <CopyClaimButton
                claimNumber={claimIndex + 1}
                getText={() =>
                  claimCopyText(
                    claim,
                    sources,
                    summary,
                    sourcesKnown,
                    t,
                    tVerdict
                  )
                }
              />
            </span>
          </div>
        </div>
      </header>

      {hasBody && (
        <div className="flex flex-col gap-5 px-6 py-5">
          {doubt && (
            <p className="flex items-start gap-2.5 rounded-lg bg-verdict-uncertain-soft px-3.5 py-2.5 text-sm leading-relaxed text-body">
              <QuestionIcon
                className="mt-0.5 size-4.5 shrink-0 text-ink"
                aria-hidden
              />
              <span>
                <b className="font-bold text-ink">{t(`doubt.${doubt}.lead`)}</b>{' '}
                {t(`doubt.${doubt}.rest`)}
              </span>
            </p>
          )}
          {claim.why && (
            <div className="print:break-inside-avoid">
              <h3 className="text-xs font-bold tracking-[.12em] text-muted uppercase">
                {t('why')}
              </h3>
              <p className="mt-1.5 text-base leading-relaxed text-body">
                <span lang="es">{claim.why}</span>
                {sources.map(reference => (
                  <Cite
                    key={reference.number}
                    reference={reference}
                    stance={stanceForClaim(reference.source, claimIndex)}
                  />
                ))}
              </p>
            </div>
          )}
          {sources.length > 0 && (
            <div>
              <h3 className="text-xs font-bold tracking-[.12em] text-muted uppercase">
                {t('evidence')}
              </h3>
              <ul
                aria-label={t('claimSources')}
                className="divide-y divide-line"
              >
                {sources.map(({ source, number }) => (
                  <SourceRow
                    key={number}
                    source={source}
                    number={number}
                    stance={stanceForClaim(source, claimIndex)}
                  />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
