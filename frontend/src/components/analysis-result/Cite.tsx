'use client';

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { NumberedSource } from '@/lib/evidence';
import DatabaseMark from './DatabaseMark';
import StanceChip from './StanceChip';
import { DATABASE_LABEL, STUDY_TYPE_LABEL } from './format';

// Space kept between the card, its cite and the edges of the screen, in pixels.
const GAP = 8;
// The card's width where the screen allows it, in pixels.
const CARD_WIDTH = 288;

// Announces a cite card opening, so the one open before it closes.
const CARD_OPENED = 'cite-card-opened';

// Superscript number that opens its Source, with a card about it on hover or focus (WCAG 1.4.13).
export default function Cite({
  reference,
  stance,
}: {
  reference: NumberedSource;
  stance?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    width: CARD_WIDTH,
  });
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

  const dismiss = useCallback(() => {
    clearTimeout(closeTimer.current);
    setOpen(false);
  }, []);
  const show = () => {
    clearTimeout(closeTimer.current);
    window.dispatchEvent(new CustomEvent(CARD_OPENED, { detail: cardId }));
    setOpen(true);
  };
  // Delayed close so the card is not lost while crossing the gap to it, and kept while the link has focus.
  const hide = () => {
    closeTimer.current = setTimeout(() => {
      if (document.activeElement !== link.current) dismiss();
    }, 120);
  };

  // Places the card on the screen itself, above its cite when there is room and below otherwise, inside the screen's sides.
  const place = useCallback(() => {
    if (!link.current || !card.current) return;
    const anchor = link.current.getBoundingClientRect();
    const screenWidth = document.documentElement.clientWidth;
    const width = Math.min(CARD_WIDTH, screenWidth - 2 * GAP);
    const above = anchor.top - GAP - card.current.offsetHeight;
    const centred = anchor.left + anchor.width / 2 - width / 2;
    setPosition({
      top: above >= GAP ? above : anchor.bottom + GAP,
      left: Math.min(Math.max(centred, GAP), screenWidth - GAP - width),
      width,
    });
  }, []);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  // Escape or another card opening closes the card, and it follows its cite as the page scrolls or resizes.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    const onOtherOpened = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== cardId) dismiss();
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener(CARD_OPENED, onOtherOpened);
    window.addEventListener('scroll', place, { capture: true, passive: true });
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener(CARD_OPENED, onOtherOpened);
      window.removeEventListener('scroll', place, { capture: true });
      window.removeEventListener('resize', place);
    };
  }, [open, cardId, dismiss, place]);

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
        // Fixed to the screen and over the sticky bars, so no container clips it and no bar covers it.
        style={position}
        className="fixed z-60 rounded-xl border border-line bg-white p-3 text-left text-xs leading-snug font-normal text-body shadow-lg print:hidden"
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
