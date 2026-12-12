import DatabaseMark from './DatabaseMark';
import { DATABASE_LABEL, STUDY_TYPE_LABEL, getStanceInfo } from './format';
import type { SourceType } from './types';

export default function SourceRow({
  source,
  number,
  stance,
}: {
  source: SourceType;
  number: number;
  stance?: string | null;
}) {
  const stanceInfo = getStanceInfo(stance);
  const database = DATABASE_LABEL[source.database];
  const meta = [
    source.study_type && STUDY_TYPE_LABEL[source.study_type],
    source.year,
    `vía ${database}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className="flex gap-3.5 py-4 first:pt-0.5 last:pb-0.5 print:break-inside-avoid">
      <DatabaseMark database={source.database} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold text-ink underline-offset-2 hover:text-primary hover:underline focus:ring-2 focus:ring-primary/20 focus:outline-none"
          >
            [{number}] {source.source || database}
          </a>
          {meta && <span className="text-xs text-faint">{meta}</span>}
          {stanceInfo && (
            <span
              className={`ml-auto inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-2xs font-bold tracking-wide uppercase ${stanceInfo.className}`}
            >
              <stanceInfo.Icon className="size-3" aria-hidden />
              {stanceInfo.text}
            </span>
          )}
        </div>
        {source.quote ? (
          // A whole sentence of the Source's abstract, with its translation when the pipeline made one.
          <blockquote className="mt-2 border-l-2 border-line-strong pl-3">
            {source.quote_es && (
              <p className="text-sm leading-relaxed text-body">
                «{source.quote_es}»
              </p>
            )}
            <p
              lang="en"
              className={`text-xs leading-relaxed text-muted italic ${source.quote_es ? 'mt-1.5' : ''}`}
            >
              {source.quote_es ? source.quote : `«${source.quote}»`}
            </p>
            {/* Labelled as automatic, since a model wrote the translation, unlike the quote. */}
            {source.quote_es && (
              <p className="mt-1.5 text-2xs text-faint not-italic">
                Traducción automática
              </p>
            )}
          </blockquote>
        ) : (
          // Drug labels and unquoted studies have no quote, so their title says what they are.
          <p className="mt-1.5 text-sm leading-relaxed text-body">
            {source.title}
          </p>
        )}
      </div>
    </li>
  );
}
