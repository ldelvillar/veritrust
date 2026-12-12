'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { NumberedSource } from '@/lib/evidence';
import DatabaseMark from './DatabaseMark';
import StanceChip from './StanceChip';
import { DATABASE_LABEL, STUDY_TYPE_LABEL } from './format';

// Space kept between the card, its cite and the edges of the screen, in pixels.
const GAP = 8;

// Superscript number that opens its Source, with a card about it on hover or focus (WCAG 1.4.13).
export default function Cite({
  reference,
  stance,
}: {
  reference: NumberedSource;
  stance?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const cardHovered = useRef(false);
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
    cardHovered.current = false;
    setOpen(false);
  };

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  // Escape closes the card however it opened, and scrolling or resizing closes it rather than leave it behind.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', dismiss, {
      capture: true,
      passive: true,
    });
    window.addEventListener('resize', dismiss);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', dismiss, { capture: true });
      window.removeEventListener('resize', dismiss);
    };
  }, [open]);

  // Places the card on the screen itself, above its cite when there is room and below otherwise, inside the screen's sides.
  useLayoutEffect(() => {
    if (!open || !link.current || !card.current) return;
    const anchor = link.current.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = card.current;
    const screenWidth = document.documentElement.clientWidth;
    const above = anchor.top - GAP - height;
    const centred = anchor.left + anchor.width / 2 - width / 2;
    setPosition({
      top: above >= GAP ? above : anchor.bottom + GAP,
      left: Math.min(Math.max(centred, GAP), screenWidth - GAP - width),
    });
  }, [open]);

  return (
    <span
      className="relative -top-1.5 inline-block leading-none"
      onMouseEnter={show}
      onMouseLeave={hide}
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
          if (!cardHovered.current) dismiss();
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
        // Fixed to the screen and over the sticky bars, so no container clips it and no bar covers it.
        style={{ top: position.top, left: position.left }}
        onMouseEnter={() => {
          cardHovered.current = true;
        }}
        onMouseLeave={() => {
          cardHovered.current = false;
        }}
        className="fixed z-60 w-72 max-w-[calc(100vw-1rem)] rounded-xl border border-line bg-white p-3 text-left text-xs leading-snug font-normal text-body shadow-lg print:hidden"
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
