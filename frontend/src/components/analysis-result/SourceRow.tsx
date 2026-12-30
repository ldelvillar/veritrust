import { useTranslations } from 'next-intl';
import DatabaseMark from './DatabaseMark';
import StanceChip from './StanceChip';
import { DATABASE_LABEL } from './format';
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
  const t = useTranslations('report');
  const studyType = source.study_type && t(`studyType.${source.study_type}`);
  const meta = [
    source.source,
    source.year,
    t('via', { database: DATABASE_LABEL[source.database] }),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className="flex gap-3.5 py-5 first:pt-3 last:pb-1 print:break-inside-avoid">
      <DatabaseMark database={source.database} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('sourceTitleLabel', { number, title: source.title })}
            className="min-w-0 flex-[1_1_16rem] rounded-xs text-sm leading-snug font-bold text-ink underline-offset-2 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            [{number}] {source.title}
          </a>
          <StanceChip stance={stance} className="shrink-0" />
        </div>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span
            className={`rounded-md border px-1.5 py-0.5 font-semibold ${studyType ? 'border-line-strong bg-surface-subtle text-ink' : 'border-dashed border-line-strong text-muted'}`}
          >
            {studyType || t('studyTypeUnknown')}
          </span>
          <span>{meta}</span>
        </p>
        {source.quote && (
          // A whole sentence of the Source's abstract, with its translation when the pipeline made one.
          <blockquote className="mt-2.5 border-l-2 border-line-strong pl-3">
            {source.quote_es && (
              <p lang="es" className="text-sm leading-relaxed text-body">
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
              <p className="mt-1.5 text-xs text-faint not-italic">
                {t('machineTranslation')}
              </p>
            )}
          </blockquote>
        )}
      </div>
    </li>
  );
}
