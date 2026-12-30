'use client';

import { useTranslations } from 'next-intl';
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
import { DATABASE_LABEL } from './format';

// Space kept between the card, its cite and the edges of the screen, in pixels.
const GAP = 8;
// The card's width where the screen allows it, in pixels.
const CARD_WIDTH = 288;
// Time the pointer has to cross the gap from the number to the card, in milliseconds.
const LEAVE_GRACE = 120;

interface CardState {
  hovered: boolean;
  focused: boolean;
  dismissed: boolean;
  inView: boolean;
  activatedAt: number;
}

interface CardEntry {
  state: CardState;
  show: (shown: boolean) => void;
  follow: () => void;
}

// Every cite card on the page, so they are resolved together and only one shows.
const cards = new Map<string, CardEntry>();
let activations = 0;

const engaged = (s: CardState) => s.hovered || s.focused;
const wants = (s: CardState) => engaged(s) && !s.dismissed && s.inView;

// Shows the most recently activated card that wants to show, and hides every other.
function refreshCards() {
  let latest: CardEntry | null = null;
  for (const entry of cards.values()) {
    if (
      wants(entry.state) &&
      (!latest || entry.state.activatedAt > latest.state.activatedAt)
    )
      latest = entry;
  }
  for (const entry of cards.values()) entry.show(entry === latest);
  listenWhileEngaged();
}

// Escape, while a card is on screen, dismisses every card the pointer or focus is on, so none takes its place.
function onKey(event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  if (![...cards.values()].some(entry => wants(entry.state))) return;
  for (const { state } of cards.values())
    if (engaged(state)) state.dismissed = true;
  refreshCards();
}

// Each engaged card follows its cite as the page scrolls or resizes.
function onMove() {
  for (const entry of cards.values()) if (engaged(entry.state)) entry.follow();
}

let listening = false;

// Listens for Escape, scrolling and resizing only while the pointer or focus is on some cite.
function listenWhileEngaged() {
  const needed = [...cards.values()].some(entry => engaged(entry.state));
  if (needed === listening) return;
  listening = needed;
  if (needed) {
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onMove, { capture: true, passive: true });
    window.addEventListener('resize', onMove);
  } else {
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('scroll', onMove, { capture: true });
    window.removeEventListener('resize', onMove);
  }
}

// Superscript number that opens its Source, with a card shown on hover or focus that stays while either lasts, dismisses with Escape, shows one at a time and follows its visible cite (WCAG 1.4.13).
export default function Cite({
  reference,
  stance,
}: {
  reference: NumberedSource;
  stance?: string | null;
}) {
  const t = useTranslations('report');
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const state = useRef<CardState>({
    hovered: false,
    focused: false,
    dismissed: false,
    inView: true,
    activatedAt: 0,
  });
  const link = useRef<HTMLAnchorElement>(null);
  const card = useRef<HTMLSpanElement>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const cardId = useId();
  const { source, number } = reference;
  const journal = source.source || DATABASE_LABEL[source.database];
  const label = t('sourceLabel', {
    number,
    origin: [journal, source.year].filter(Boolean).join(', '),
  });
  const meta = [
    source.study_type && t(`studyType.${source.study_type}`),
    source.year,
  ]
    .filter(Boolean)
    .join(' · ');

  // Records a change to the pointer, focus or visibility, and lets the page decide which card shows.
  const update = useCallback(() => {
    const s = state.current;
    if (!engaged(s)) s.dismissed = false;
    refreshCards();
  }, []);

  // Whether the cite's centre is on screen and not under a sticky bar or anything else.
  const track = useCallback(() => {
    if (!link.current) return;
    const anchor = link.current.getBoundingClientRect();
    const x = anchor.left + anchor.width / 2;
    const y = anchor.top + anchor.height / 2;
    const onScreen =
      x >= 0 && y >= 0 && x <= window.innerWidth && y <= window.innerHeight;
    // Cite cards are skipped, so another open card does not count as covering this cite.
    const hit = onScreen
      ? document
          .elementsFromPoint?.(x, y)
          .find(element => !element.closest('[data-cite-card]'))
      : undefined;
    state.current.inView = onScreen && (!hit || link.current.contains(hit));
    update();
  }, [update]);

  // Places the card above its cite when it fits and below otherwise, inside the screen's sides, measured at its final width.
  const place = useCallback(() => {
    if (!link.current || !card.current) return;
    const anchor = link.current.getBoundingClientRect();
    const screenWidth = document.documentElement.clientWidth;
    const width = Math.min(CARD_WIDTH, screenWidth - 2 * GAP);
    card.current.style.width = `${width}px`;
    const above = anchor.top - GAP - card.current.offsetHeight;
    const centred = anchor.left + anchor.width / 2 - width / 2;
    const top = above >= GAP ? above : anchor.bottom + GAP;
    const left = Math.min(Math.max(centred, GAP), screenWidth - GAP - width);
    setPosition(prev =>
      prev.top === top && prev.left === left ? prev : { top, left }
    );
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    cards.set(cardId, {
      state: state.current,
      show: setOpen,
      follow: () => {
        track();
        if (wants(state.current)) place();
      },
    });
    return () => {
      clearTimeout(leaveTimer.current);
      cards.delete(cardId);
      refreshCards();
    };
  }, [cardId, track, place]);

  const activate = () => {
    state.current.activatedAt = ++activations;
    track();
  };

  return (
    <span
      className="relative -top-1.5 inline-block leading-none"
      onMouseEnter={() => {
        clearTimeout(leaveTimer.current);
        if (!state.current.hovered) state.current.dismissed = false;
        state.current.hovered = true;
        activate();
      }}
      onMouseLeave={() => {
        leaveTimer.current = setTimeout(() => {
          state.current.hovered = false;
          update();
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
          state.current.dismissed = false;
          activate();
        }}
        onBlur={() => {
          state.current.focused = false;
          update();
        }}
        className="mx-px inline-grid h-4 min-w-4 place-items-center rounded bg-primary-soft px-1 text-xs leading-none font-bold text-primary-strong no-underline transition hover:bg-primary-fill hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {number}
      </a>
      <span
        ref={card}
        id={cardId}
        role="tooltip"
        data-cite-card
        hidden={!open}
        // Fixed to the screen and over the sticky bars, so no container clips it and no bar covers it; its width is set while placing it.
        style={position}
        className="fixed z-60 rounded-xl border border-line bg-card p-3 text-left text-xs leading-snug font-normal text-body shadow-lg print:hidden"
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
