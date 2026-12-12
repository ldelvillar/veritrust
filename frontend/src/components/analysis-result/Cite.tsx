'use client';

import { useState } from 'react';
import type { NumberedSource } from '@/lib/evidence';
import DatabaseMark from './DatabaseMark';
import StanceChip from './StanceChip';
import { DATABASE_LABEL, STUDY_TYPE_LABEL } from './format';

// Superscript number that opens its Source, with a card about it on hover or focus.
export default function Cite({
  reference,
  stance,
}: {
  reference: NumberedSource;
  stance?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const { source, number } = reference;
  const journal = source.source || DATABASE_LABEL[source.database];
  const label = `Fuente ${number}: ${[journal, source.year].filter(Boolean).join(', ')} (se abre en una pestaña nueva)`;
  const meta = [
    source.study_type && STUDY_TYPE_LABEL[source.study_type],
    source.year,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <span
      className="relative -top-1.5 inline-block leading-none"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <a
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={event => {
          if (event.key === 'Escape') setOpen(false);
        }}
        className="mx-px inline-grid h-4 min-w-4 place-items-center rounded bg-primary-soft px-1 text-2xs leading-none font-bold text-primary-strong no-underline transition hover:bg-primary hover:text-white focus:ring-2 focus:ring-primary/30 focus:outline-none"
      >
        {number}
      </a>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-30 mb-2 block w-72 -translate-x-1/2 rounded-xl border border-line bg-white p-3 text-left align-baseline text-xs leading-snug font-normal text-body shadow-lg print:hidden"
        >
          <span className="flex items-center gap-2.5">
            <DatabaseMark database={source.database} size="sm" />
            <span className="min-w-0">
              <b className="block truncate font-bold text-ink">{journal}</b>
              {meta && <span className="text-faint">{meta}</span>}
            </span>
          </span>
          <span className="mt-2 line-clamp-2 block font-semibold text-ink">
            {source.title}
          </span>
          <StanceChip stance={stance} className="mt-2" />
        </span>
      )}
    </span>
  );
}
