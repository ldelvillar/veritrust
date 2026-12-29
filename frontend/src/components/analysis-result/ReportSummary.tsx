import { useTranslations } from 'next-intl';
import MedicalCross from '@/assets/MedicalCross';
import type { NumberedSource } from '@/lib/evidence';
import Cite from './Cite';

export interface SummaryLine {
  text: string;
  cites: NumberedSource[];
}

export default function ReportSummary({ lines }: { lines: SummaryLine[] }) {
  const t = useTranslations('report');
  if (lines.length === 0) return null;

  return (
    <section
      aria-labelledby="summary-heading"
      className="rounded-2xl border border-line bg-card px-6 py-5 shadow-sm md:px-8 print:break-inside-avoid"
    >
      <h2
        id="summary-heading"
        className="flex items-center gap-2 text-sm font-bold text-ink"
      >
        <MedicalCross className="size-4 text-primary" aria-hidden />
        {t('summary')}
      </h2>
      <ul className="mt-3 space-y-2.5">
        {lines.map((line, index) => (
          <li
            key={index}
            className="flex gap-3 text-base leading-relaxed text-body"
          >
            <span
              className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary"
              aria-hidden
            />
            <span className="min-w-0">
              <span lang="es">{line.text}</span>
              {line.cites.map(reference => (
                <Cite key={reference.number} reference={reference} />
              ))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
