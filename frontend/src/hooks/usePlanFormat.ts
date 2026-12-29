import { useMemo } from 'react';
import { useLocale } from 'next-intl';

// Billing dates in Madrid time, since the Allowance renews there on the 1st at 00:00.
const TIME_ZONE = 'Europe/Madrid';

// Dates and counts of a Plan as the person's language writes them.
export function usePlanFormat() {
  const locale = useLocale();
  return useMemo(() => {
    const dates = (options: Intl.DateTimeFormatOptions) => {
      const formatter = new Intl.DateTimeFormat(locale, {
        ...options,
        timeZone: TIME_ZONE,
      });
      return (iso: string) => formatter.format(new Date(iso));
    };
    // Always grouped, since Spanish leaves «3000» without a dot and the landing writes «3.000».
    const counts = new Intl.NumberFormat(locale, { useGrouping: 'always' });
    return {
      formatDate: dates({ day: 'numeric', month: 'long' }),
      // Abbreviated for the menu's plan card, where «1 nov» has to fit beside the usage.
      formatShortDate: dates({ day: 'numeric', month: 'short' }),
      // With the year, since a yearly renewal or a cancellation can fall next year.
      formatFullDate: dates({ day: 'numeric', month: 'long', year: 'numeric' }),
      formatCount: (value: number) => counts.format(value),
    };
  }, [locale]);
}
