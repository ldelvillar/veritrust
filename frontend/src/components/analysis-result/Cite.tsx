'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { NumberedSource } from '@/lib/evidence';
import DatabaseMark from './DatabaseMark';
import StanceChip from './StanceChip';
import { DATABASE_LABEL, STUDY_TYPE_LABEL } from './format';

// Space kept between the card and the edges of the screen, in pixels.
const EDGE = 8;

// Superscript number that opens its Source, with a card about it on hover or focus (WCAG 1.4.13).
export default function Cite({
  reference,
  stance,
}: {
  reference: NumberedSource;
  stance?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [shift, setShift] = useState(0);
  const [below, setBelow] = useState(false);
  const hovered = useRef(false);
  const link = useRef<HTMLAnchorElement>(null);
  const card = useRef<HTMLSpanElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const cardId = useId();
  const { source, number } = reference;
  const journal = source.source || DATABASE_LABEL[source.database];
  const label = `Fuente ${number}: ${[journal, source.year].filter(Boolean).join(', ')} (se abre en una pestaña nueva)`;
  const meta = [
    source.study_type && STUDY_TYPE_LABEL[source.study_type],
    source.year,
  ]
    .filter(Boolean)
    .join(' · ');

  const show = () => {
    clearTimeout(closeTimer.current);
    setOpen(true);
  };
  // Delayed close so the card is not lost while crossing the gap to it, and kept while the link has focus.
  const hide = () => {
    closeTimer.current = setTimeout(() => {
      if (document.activeElement !== link.current) setOpen(false);
    }, 120);
  };
  const dismiss = () => {
    clearTimeout(closeTimer.current);
    setOpen(false);
  };

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  // Escape closes the card however it opened, hover included.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // Keeps the card on screen: sideways beside a cite near an edge, and under it when there is no room above.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      if (!link.current || !card.current) return;
      const anchor = link.current.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = card.current;
      const screenWidth = document.documentElement.clientWidth;
      const left = anchor.left + anchor.width / 2 - width / 2;
      const right = left + width;
      if (left < EDGE) setShift(EDGE - left);
      else if (right > screenWidth - EDGE) setShift(screenWidth - EDGE - right);
      else setShift(0);
      setBelow(anchor.top - height - EDGE < EDGE);
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open]);

  return (
    <span
      className="relative -top-1.5 inline-block leading-none"
      onMouseEnter={() => {
        hovered.current = true;
        show();
      }}
      onMouseLeave={() => {
        hovered.current = false;
        hide();
      }}
    >
      <a
        ref={link}
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        aria-describedby={cardId}
        onFocus={show}
        onBlur={() => {
          if (!hovered.current) dismiss();
        }}
        className="mx-px inline-grid h-4 min-w-4 place-items-center rounded bg-primary-soft px-1 text-2xs leading-none font-bold text-primary-strong no-underline transition hover:bg-primary hover:text-white focus:ring-2 focus:ring-primary/30 focus:outline-none"
      >
        {number}
      </a>
      <span
        ref={card}
        id={cardId}
        role="tooltip"
        hidden={!open}
        style={{ transform: `translateX(calc(-50% + ${shift}px))` }}
        className={`absolute left-1/2 z-30 w-72 ${below ? 'top-full mt-2' : 'bottom-full mb-2'} max-w-[calc(100vw-1rem)] rounded-xl border border-line bg-white p-3 text-left align-baseline text-xs leading-snug font-normal text-body shadow-lg print:hidden`}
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
    </span>
  );
}
