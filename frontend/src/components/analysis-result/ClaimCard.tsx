import BookIcon from '@/assets/Book';
import DocumentIcon from '@/assets/Document';
import { stanceForClaim, type NumberedSource } from '@/lib/evidence';
import Bar from './Bar';
import Cite from './Cite';
import JumpLink, { claimCardId, claimTextId } from './JumpLink';
import SourceRow from './SourceRow';
import { VERDICT_META } from './format';
import type { ClaimType } from './types';

export default function ClaimCard({
  claim,
  claimIndex,
  sources,
  showEvidence,
  inText,
}: {
  claim: ClaimType;
  claimIndex: number;
  sources: NumberedSource[];
  showEvidence: boolean;
  // Whether the claim's excerpt is marked in «Texto analizado», so the card can link back to it.
  inText: boolean;
}) {
  const meta = VERDICT_META[claim.verdict];
  const confidencePct = Math.round(claim.confidence * 100);
  const hasBody = Boolean(claim.why) || showEvidence;

  return (
    <article
      id={claimCardId(claimIndex)}
      tabIndex={-1}
      className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-white shadow-sm focus:outline-none"
    >
      <header
        className={`flex gap-4 bg-surface-subtle px-6 py-5 ${hasBody ? 'border-b border-line' : ''}`}
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink-deep text-sm font-bold text-white">
          {claimIndex + 1}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-snug font-semibold text-ink">
            {claim.text}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-2xs font-bold tracking-wide uppercase ${meta.pill}`}
            >
              <span
                className={`size-1.5 rounded-full ${meta.solid}`}
                aria-hidden
              />
              {meta.label}
            </span>
            <span className="flex items-center gap-2 text-xs font-semibold text-muted">
              <Bar
                percent={confidencePct}
                track="h-1.5 w-20 bg-line"
                fill="bg-ink"
              />
              {confidencePct}% de confianza
            </span>
            {inText && (
              <JumpLink
                to={claimTextId(claimIndex)}
                className="ml-auto inline-flex items-center gap-1 rounded-sm text-xs font-bold text-primary underline-offset-2 hover:underline focus:ring-2 focus:ring-primary/30 focus:outline-none print:hidden"
              >
                <DocumentIcon className="size-3.5" aria-hidden />
                Ver en el texto
              </JumpLink>
            )}
          </div>
        </div>
      </header>

      {hasBody && (
        <div className="px-6 py-5">
          {claim.why && (
            <>
              <h3 className="text-2xs font-bold tracking-[.12em] text-faint uppercase">
                Por qué
              </h3>
              <p className="mt-1.5 mb-5 text-base leading-relaxed text-body">
                {claim.why}
                {sources.map(reference => (
                  <Cite
                    key={reference.number}
                    reference={reference}
                    stance={stanceForClaim(reference.source, claimIndex)}
                  />
                ))}
              </p>
            </>
          )}
          {showEvidence && (
            <>
              <h3 className="text-2xs font-bold tracking-[.12em] text-faint uppercase">
                Evidencia
              </h3>
              {sources.length > 0 ? (
                <ul
                  aria-label="Fuentes sobre esta afirmación"
                  className="mt-2 divide-y divide-line"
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
              ) : (
                <p className="mt-2 flex items-center gap-2 text-xs font-medium text-faint">
                  <BookIcon className="size-3.5 shrink-0" />
                  Sin evidencia directa en nuestras fuentes para esta
                  afirmación.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </article>
  );
}
