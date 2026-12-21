'use client';

import { useSyncExternalStore } from 'react';

// The server cannot know the viewer's zone, so it and the hydration render use this one and the browser then switches to its own.
const SERVER_TIME_ZONE = 'Europe/Madrid';

const dayFormats = (timeZone?: string) => ({
  short: new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone,
  }),
  long: new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone,
  }),
  time: new Intl.DateTimeFormat('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }),
});

const viewerFormats = dayFormats();
const serverFormats = dayFormats(SERVER_TIME_ZONE);

const shortText = (date: Date, f: typeof viewerFormats) =>
  f.short.format(date).replace('.', '');

// Joined by hand, since newer ICU versions write «a las» between the date and the time.
const fullText = (date: Date, f: typeof viewerFormats) =>
  `${f.long.format(date)}, ${f.time.format(date)}`;

const subscribe = () => () => {};

// Text in the viewer's zone in the browser, and in the server's during SSR and hydration, which React then swaps without a mismatch.
function useZonedText(
  date: Date | null,
  format: (date: Date, f: typeof viewerFormats) => string
) {
  return useSyncExternalStore(
    subscribe,
    () => (date ? format(date, viewerFormats) : ''),
    () => (date ? format(date, serverFormats) : '')
  );
}

// When the analysis finished: a reanalysis renews it, so it always matches the result on screen.
export default function AnalyzedDate({ at }: { at?: string | null }) {
  // The API sends «2026-10-21 14:19:00+00:00», which not every browser parses without the T.
  const parsed = at ? new Date(at.replace(' ', 'T')) : null;
  const date = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
  const short = useZonedText(date, shortText);
  const full = useZonedText(date, fullText);
  if (!date) return null;

  return (
    <span className="shrink-0 text-xs whitespace-nowrap text-muted sm:text-sm print:hidden">
      <span aria-hidden className="hidden sm:inline">
        ·{' '}
      </span>
      <time dateTime={date.toISOString()} title={`Analizado el ${full}`}>
        <span className="sr-only">Analizado el </span>
        {short}
      </time>
    </span>
  );
}
