import { Fragment } from 'react';
import Link from 'next/link';
import Arrow from '@/assets/Arrow';
import PublicButton from '@/components/PublicButton';
import {
  getStanceInfo,
  VERDICT_LABEL,
} from '@/components/analysis-result/format';
import { annotate } from '@/lib/claimSpans';
import { groupSourcesByClaim, stanceForClaim } from '@/lib/evidence';
import { SAMPLE_REPORT } from '../_data/sampleReport';
import { container } from './container';

const { segments } = annotate(SAMPLE_REPORT.input_text, SAMPLE_REPORT.claims);

/** Each claim of the sample report with the quoted source that settles it. */
const notes = groupSourcesByClaim(
  SAMPLE_REPORT.claims,
  SAMPLE_REPORT.sources
).groups.map(({ claim, sources }, i) => {
  const source = sources.find(candidate => candidate.quote_es);
  return {
    n: i + 1,
    verdict: claim.verdict,
    source,
    stance: source && getStanceInfo(stanceForClaim(source, i))?.text,
  };
});

/** The analysed text with every claim underlined and numbered, like a corrected proof. */
function MarkedText() {
  return (
    <p className="font-display text-display-sm text-ink md:text-display-md lg:text-display-lg lg:leading-tight">
      {segments.map(segment =>
        segment.claim === undefined ? (
          segment.text
        ) : (
          <Fragment key={segment.claim}>
            <mark
              className="animate-underline bg-transparent text-ink"
              style={{ animationDelay: `${300 + segment.claim * 700}ms` }}
            >
              {segment.text}
            </mark>
            <sup className="top-0 ml-1 align-super font-sans text-sm font-semibold text-verdict-fake-ink">
              {segment.claim + 1}
            </sup>
          </Fragment>
        )
      )}
    </p>
  );
}

export default function Hero() {
  return (
    <>
      <section className="bg-primary pt-14 pb-36 text-white md:pt-20 md:pb-44">
        <div
          className={`${container} grid items-end gap-x-16 gap-y-7 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]`}
        >
          <h1 className="font-display text-display-md font-normal tracking-[-0.01em] text-balance text-white md:text-display-lg">
            Detecta la desinformación médica, afirmación por afirmación
          </h1>
          <div>
            <p className="max-w-130 text-lg leading-relaxed text-white/90">
              Pega un texto o un enlace. VeriTrust busca cada afirmación en la
              literatura científica y te dice si es verdadera, falsa o dudosa,
              con las fuentes a la vista.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <PublicButton href="/demo" variant="light" size="lg">
                Solicitar demo
              </PublicButton>
              <PublicButton href="/app/analisis" variant="outline" size="lg">
                Analizar gratis
              </PublicButton>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-label="Ejemplo de análisis"
        className={`${container} -mt-24 md:-mt-28`}
      >
        <div className="grid overflow-hidden rounded-xl border border-line-strong bg-white lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="flex flex-col justify-between gap-10 p-6 md:p-9">
            <div>
              <p className="mb-5 text-sm text-muted">
                Texto analizado el 14 de octubre de 2026
              </p>
              <MarkedText />
            </div>
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
              <p className="flex items-end gap-4">
                <b className="font-display text-7xl leading-[0.8] font-normal text-verdict-fake-ink">
                  {SAMPLE_REPORT.credibility}
                </b>
                <span className="text-sm leading-snug text-muted">
                  <span className="block text-base font-semibold text-verdict-fake-ink">
                    {VERDICT_LABEL.fake}
                  </span>
                  Credibilidad sobre 100
                </span>
              </p>
              <Link
                href="/ejemplo"
                className="inline-flex items-center gap-2 text-base font-semibold text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary"
              >
                Ver el informe completo
                <Arrow className="size-4 rotate-270" />
              </Link>
            </div>
          </div>

          <ol className="flex flex-col divide-y divide-line-strong border-line-strong bg-surface-subtle max-lg:border-t lg:border-l">
            {notes.map(note => (
              <li
                key={note.n}
                className="flex flex-1 gap-4 p-6 md:px-8 md:py-7"
              >
                <span
                  aria-hidden="true"
                  className="w-3 shrink-0 text-base font-semibold text-verdict-fake-ink"
                >
                  {note.n}
                </span>
                {note.source && (
                  <div>
                    <p className="text-base font-semibold text-verdict-fake-ink">
                      {VERDICT_LABEL[note.verdict]}
                    </p>
                    <blockquote className="mt-1.5 text-sm leading-relaxed text-body">
                      «{note.source.quote_es}»
                    </blockquote>
                    <p className="mt-3 text-sm leading-snug text-muted">
                      <a
                        lang="en"
                        href={note.source.url ?? undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline decoration-line-strong underline-offset-3 transition-colors hover:text-primary hover:decoration-primary"
                      >
                        {note.source.title}
                      </a>{' '}
                      {note.source.year}. {note.stance} la afirmación.
                      Traducción automática del inglés.
                    </p>
                  </div>
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
