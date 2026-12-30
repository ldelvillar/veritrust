'use client';

import { type Locale, useLocale, useTranslations } from 'next-intl';

import { useViewerTimeZone } from '@/hooks/useViewerTimeZone';

const dayFormats = (locale: Locale, timeZone: string) => ({
  short: new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone,
  }),
  long: new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone,
  }),
  time: new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }),
});

type DayFormats = ReturnType<typeof dayFormats>;

// Joined by hand, since newer ICU versions write «a las» between the date and the time.
const fullText = (date: Date, f: DayFormats) =>
  `${f.long.format(date)}, ${f.time.format(date)}`;

// When the analysis finished: a reanalysis renews it, so it always matches the result on screen.
export default function AnalyzedDate({ at }: { at?: string | null }) {
  const t = useTranslations('report');
  // The API sends «2026-10-21 14:19:00+00:00», which not every browser parses without the T.
  const parsed = at ? new Date(at.replace(' ', 'T')) : null;
  const date = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
  const locale = useLocale();
  const timeZone = useViewerTimeZone();
  if (!date) return null;

  const formats = dayFormats(locale, timeZone);
  const short = formats.short.format(date);
  const full = fullText(date, formats);

  return (
    <span className="shrink-0 text-xs whitespace-nowrap text-muted sm:text-sm print:hidden">
      <span aria-hidden className="hidden sm:inline">
        ·{' '}
      </span>
      <time
        dateTime={date.toISOString()}
        title={t('analyzedOn', { date: full })}
      >
        <span className="sr-only">{t('analyzedOn', { date: short })}</span>
        <span aria-hidden>{short}</span>
      </time>
    </span>
  );
}
