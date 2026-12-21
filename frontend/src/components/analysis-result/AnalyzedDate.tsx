// A fixed zone keeps the server and the browser to the same text, and a late-evening finish on its Madrid day.
const TIME_ZONE = 'Europe/Madrid';

const shortFormat = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: TIME_ZONE,
});

const longFormat = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TIME_ZONE,
});

const timeFormat = new Intl.DateTimeFormat('es-ES', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: TIME_ZONE,
});

// When the analysis finished: a reanalysis renews it, so it always matches the result on screen.
export default function AnalyzedDate({ at }: { at?: string | null }) {
  if (!at) return null;
  // The API sends «2026-10-21 14:19:00+00:00», which not every browser parses without the T.
  const date = new Date(at.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return null;

  // Joined by hand, since newer ICU versions write «a las» between the date and the time.
  const full = `${longFormat.format(date)}, ${timeFormat.format(date)}`;

  return (
    <span className="shrink-0 text-xs whitespace-nowrap text-muted sm:text-sm print:hidden">
      <span aria-hidden className="hidden sm:inline">
        ·{' '}
      </span>
      <time
        dateTime={date.toISOString()}
        title={`Analizado el ${full} (hora de Madrid)`}
      >
        <span className="sr-only">Analizado el </span>
        {shortFormat.format(date).replace('.', '')}
      </time>
    </span>
  );
}
