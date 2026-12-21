'use client';

import { useEffect, useRef } from 'react';
import Chevron from '@/assets/Chevron';
import GlobeIcon from '@/assets/Globe';
import { countByDatabase, type NumberedSource } from '@/lib/evidence';
import DatabaseMark from './DatabaseMark';
import { DATABASE_LABEL, displayUrl, pluralize } from './format';
import type { Database } from './types';

export default function References({
  references,
  searchedDatabases,
}: {
  references: NumberedSource[];
  searchedDatabases: Database[];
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

  // Without Sources the block still says which databases answered.
  if (references.length === 0 && searchedDatabases.length === 0) return null;

  return (
    <details
      ref={details}
      className="group rounded-2xl border border-line bg-white"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-6 py-4 focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none print:break-after-avoid [&::-webkit-details-marker]:hidden">
        <span className="text-sm font-bold text-ink">
          Referencias{' '}
          <span className="font-semibold text-muted">
            · {pluralize(references.length, 'fuente', 'fuentes')} ·{' '}
            {pluralize(
              searchedDatabases.length,
              'base consultada',
              'bases consultadas'
            )}
          </span>
        </span>
        <Chevron
          className="size-4 text-muted transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="border-t border-line px-6 pt-4 pb-5">
        {references.length > 0 && (
          <ol className="space-y-2.5">
            {references.map(({ source, number }) => (
              <li
                key={number}
                className="flex gap-3 text-xs leading-relaxed print:break-inside-avoid"
              >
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
        )}

        <div
          className={
            references.length > 0 ? 'mt-5 border-t border-line pt-4' : ''
          }
        >
          <h3 className="text-xs font-bold tracking-[.12em] text-faint uppercase">
            Bases consultadas
          </h3>
          <ul className="mt-3 flex flex-wrap items-center gap-x-7 gap-y-3">
            {countByDatabase(
              searchedDatabases,
              references.map(ref => ref.source)
            ).map(({ database, count }) => (
              <li key={database} className="flex items-center gap-2.5">
                {/* Only the mark is greyed out, so the name and label keep their contrast. */}
                <span
                  className={`inline-flex ${count ? '' : 'opacity-50 grayscale'}`}
                >
                  <DatabaseMark database={database} size="sm" />
                </span>
                <span
                  className={`text-sm font-bold ${count ? 'text-ink' : 'text-muted'}`}
                >
                  {DATABASE_LABEL[database]}
                </span>
                <span className="text-xs font-semibold text-muted">
                  {count
                    ? pluralize(count, 'fuente', 'fuentes')
                    : 'Consultada, sin fuentes en el informe'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </details>
  );
}
