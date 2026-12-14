'use client';

import { useEffect, useRef } from 'react';
import Chevron from '@/assets/Chevron';
import GlobeIcon from '@/assets/Globe';
import { countByDatabase, type NumberedSource } from '@/lib/evidence';
import DatabaseMark from './DatabaseMark';
import { DATABASE_LABEL, displayUrl, pluralize } from './format';

export default function References({
  references,
}: {
  references: NumberedSource[];
}) {
  const details = useRef<HTMLDetailsElement>(null);

  // A printed or exported report always lists its references.
  useEffect(() => {
    const open = () => {
      if (details.current) details.current.open = true;
    };
    window.addEventListener('beforeprint', open);
    return () => window.removeEventListener('beforeprint', open);
  }, []);

  if (references.length === 0) return null;

  return (
    <details
      ref={details}
      className="group rounded-2xl border border-line bg-white"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-6 py-4 focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        <span className="text-sm font-bold text-ink">
          Referencias{' '}
          <span className="font-semibold text-faint">
            · {pluralize(references.length, 'fuente', 'fuentes')}
          </span>
        </span>
        <Chevron
          className="size-4 text-muted transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="border-t border-line px-6 pt-4 pb-5">
        <ol className="space-y-2.5">
          {references.map(({ source, number }) => (
            <li key={number} className="flex gap-3 text-xs leading-relaxed">
              <span className="w-5 shrink-0 font-bold text-faint">
                {number}.
              </span>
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
                  <GlobeIcon className="size-3.5 shrink-0" aria-hidden />
                  {displayUrl(source.url)}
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
                  <DatabaseMark database={database} size="sm" />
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
      </div>
    </details>
  );
}
