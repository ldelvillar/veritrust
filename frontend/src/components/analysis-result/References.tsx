import LinkIcon from '@/assets/Link';
import { countByDatabase, type NumberedSource } from '@/lib/evidence';
import DatabaseMark from './DatabaseMark';
import { DATABASE_LABEL, displayHostname, pluralize } from './format';

export default function References({
  references,
}: {
  references: NumberedSource[];
}) {
  if (references.length === 0) return null;

  return (
    <section
      aria-labelledby="references-heading"
      className="rounded-2xl border border-line bg-white px-6 py-5"
    >
      <h2 id="references-heading" className="text-sm font-bold text-ink">
        Referencias
      </h2>
      <ol className="mt-3 space-y-2.5">
        {references.map(({ source, number }) => (
          <li
            key={number}
            id={`ref-${number}`}
            className="flex scroll-mt-24 gap-3 rounded-md text-xs leading-relaxed target:bg-primary-soft"
          >
            <span className="w-5 shrink-0 font-bold text-faint">{number}.</span>
            <span className="min-w-0 text-muted">
              <span className="font-semibold text-ink">
                {source.title.replace(/\.+$/, '')}.
              </span>{' '}
              {source.source && <i>{source.source}</i>}
              {source.source && source.year && ', '}
              {source.year}
              {(source.source || source.year) && '. '}
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold break-all text-muted underline-offset-2 hover:text-primary hover:underline focus:ring-2 focus:ring-primary/20 focus:outline-none"
              >
                <LinkIcon className="size-3.5 shrink-0" aria-hidden />
                {displayHostname(source.url)}
              </a>
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-5 border-t border-line pt-4">
        <h3 className="text-2xs font-bold tracking-[.12em] text-faint uppercase">
          Bases consultadas
        </h3>
        <ul className="mt-3 flex flex-wrap items-center gap-x-7 gap-y-3">
          {countByDatabase(references.map(ref => ref.source)).map(
            ({ database, count }) => (
              <li key={database} className="flex items-center gap-2.5">
                <DatabaseMark database={database} />
                <span className="text-sm font-bold text-ink">
                  {DATABASE_LABEL[database]}
                </span>
                <span className="text-2xs font-semibold text-muted">
                  {pluralize(count, 'fuente', 'fuentes')}
                </span>
              </li>
            )
          )}
        </ul>
      </div>
    </section>
  );
}
