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
// Time the pointer has to cross the gap from the number to the card, in milliseconds.
const LEAVE_GRACE = 120;
// Window events by which each card tells the others it opened or closed, so only one shows at a time.
const CARD_OPENED = 'cite-card-opened';
const CARD_CLOSED = 'cite-card-closed';

interface CardState {
  hovered: boolean;
  focused: boolean;
  dismissed: boolean;
  hiddenBy: string | null;
  inView: boolean;
  open: boolean;
}

// Superscript number that opens its Source, with a card about it that follows the rules in the PR (WCAG 1.4.13).
export default function Cite({
  reference,
  stance,
}: {
  reference: NumberedSource;
  stance?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    width: CARD_WIDTH,
  });
  const state = useRef<CardState>({
    hovered: false,
    focused: false,
    dismissed: false,
    hiddenBy: null,
    inView: true,
    open: false,
  });
  const link = useRef<HTMLAnchorElement>(null);
  const card = useRef<HTMLSpanElement>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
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

  // Shows the card exactly when the pointer or focus is on it, it was not dismissed or hidden by another, and its cite is visible.
  const sync = useCallback(() => {
    const s = state.current;
    if (!s.hovered && !s.focused) {
      s.dismissed = false;
      s.hiddenBy = null;
    }
    setEngaged(s.hovered || s.focused);
    const next =
      (s.hovered || s.focused) && !s.dismissed && !s.hiddenBy && s.inView;
    if (next === s.open) return;
    s.open = next;
    setOpen(next);
    window.dispatchEvent(
      new CustomEvent(next ? CARD_OPENED : CARD_CLOSED, { detail: cardId })
    );
  }, [cardId]);

  // Whether the cite's centre is on screen and not under a sticky bar or anything else.
  const track = useCallback(() => {
    if (!link.current) return;
    const anchor = link.current.getBoundingClientRect();
    const x = anchor.left + anchor.width / 2;
    const y = anchor.top + anchor.height / 2;
    const onScreen =
      x >= 0 && y >= 0 && x <= window.innerWidth && y <= window.innerHeight;
    const hit = onScreen ? document.elementFromPoint?.(x, y) : null;
    state.current.inView = onScreen && (!hit || link.current.contains(hit));
    sync();
  }, [sync]);

  // Places the card above its cite when it fits and below otherwise, inside the screen's sides, measured at its final width.
  const place = useCallback(() => {
    if (!link.current || !card.current) return;
    const anchor = link.current.getBoundingClientRect();
    const screenWidth = document.documentElement.clientWidth;
    const width = Math.min(CARD_WIDTH, screenWidth - 2 * GAP);
    card.current.style.width = `${width}px`;
    const above = anchor.top - GAP - card.current.offsetHeight;
    const centred = anchor.left + anchor.width / 2 - width / 2;
    setPosition({
      top: above >= GAP ? above : anchor.bottom + GAP,
      left: Math.min(Math.max(centred, GAP), screenWidth - GAP - width),
      width,
    });
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  // Another card opening closes this one, or only hides it while this cite has focus, until that card closes.
  useEffect(() => {
    const onOpened = (event: Event) => {
      const other = (event as CustomEvent<string>).detail;
      if (other === cardId) return;
      if (state.current.focused) state.current.hiddenBy = other;
      else state.current.dismissed = true;
      sync();
    };
    const onClosed = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== state.current.hiddenBy)
        return;
      state.current.hiddenBy = null;
      sync();
    };
    window.addEventListener(CARD_OPENED, onOpened);
    window.addEventListener(CARD_CLOSED, onClosed);
    const current = state.current;
    return () => {
      window.removeEventListener(CARD_OPENED, onOpened);
      window.removeEventListener(CARD_CLOSED, onClosed);
      clearTimeout(leaveTimer.current);
      if (current.open)
        window.dispatchEvent(new CustomEvent(CARD_CLOSED, { detail: cardId }));
    };
  }, [cardId, sync]);

  // While the pointer or focus is on the cite, Escape dismisses the card and it follows the page as it scrolls or resizes.
  useEffect(() => {
    if (!engaged) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !state.current.open) return;
      state.current.dismissed = true;
      sync();
    };
    const onMove = () => {
      track();
      if (state.current.open) place();
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onMove, { capture: true, passive: true });
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onMove, { capture: true });
      window.removeEventListener('resize', onMove);
    };
  }, [engaged, sync, track, place]);

  return (
    <span
      className="relative -top-1.5 inline-block leading-none"
      onMouseEnter={() => {
        clearTimeout(leaveTimer.current);
        state.current.hovered = true;
        track();
      }}
      onMouseLeave={() => {
        leaveTimer.current = setTimeout(() => {
          state.current.hovered = false;
          sync();
        }, LEAVE_GRACE);
      }}
    >
      <a
        ref={link}
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        aria-describedby={cardId}
        onFocus={() => {
          state.current.focused = true;
          track();
        }}
        onBlur={() => {
          state.current.focused = false;
          sync();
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
