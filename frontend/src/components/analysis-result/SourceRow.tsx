import BookIcon from '@/assets/Book';
import { DATABASE_LABEL, STUDY_TYPE_LABEL, getStanceInfo } from './format';
import type { SourceType } from './types';

function sourceMeta(source: SourceType): string {
  const parts = [
    source.study_type && STUDY_TYPE_LABEL[source.study_type],
    source.source,
    source.year,
    `vía ${DATABASE_LABEL[source.database]}`,
  ].filter((part): part is string => Boolean(part));
  return parts.join(' · ');
}

export default function SourceRow({
  source,
  stance,
}: {
  source: SourceType;
  stance?: string | null;
}) {
  const stanceInfo = getStanceInfo(stance);

  return (
    <li className="flex gap-3 border-t border-line py-3.5 first:border-t-0 first:pt-0.5 print:break-inside-avoid">
      <div className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
        <BookIcon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <a
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm leading-snug font-bold text-ink underline-offset-2 hover:text-primary hover:underline focus:ring-2 focus:ring-primary/20 focus:outline-none"
        >
          {source.title}
        </a>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {stanceInfo && (
            <span
              className={`rounded-md px-2 py-0.5 text-2xs font-bold tracking-wide uppercase ${stanceInfo.className}`}
            >
              {stanceInfo.text}
            </span>
          )}
          <span className="text-2xs font-semibold text-faint">
            {sourceMeta(source)}
          </span>
        </div>
        {source.finding && source.quote && (
          <>
            {/* Labelled as automatic, since a model wrote it, unlike the quote below. */}
            <p className="mt-2 text-sm leading-snug text-ink">
              <span className="font-semibold text-muted">
                Resumen automático:
              </span>{' '}
              {source.finding}
            </p>
            {/* A whole sentence of the Source's abstract, so the summary can be checked against it. */}
            <blockquote className="mt-1.5 border-l-2 border-line pl-2.5 text-xs leading-snug text-faint italic">
              «{source.quote}»
            </blockquote>
          </>
        )}
      </div>
    </li>
  );
}
