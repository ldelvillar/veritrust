import MedicalCross from '@/assets/MedicalCross';
import { sharedStance, type NumberedSource } from '@/lib/evidence';
import Cite from './Cite';

export interface SummaryLine {
  text: string;
  cites: NumberedSource[];
}

export default function ReportSummary({
  lines,
  claimCount,
}: {
  lines: SummaryLine[];
  claimCount: number;
}) {
  if (lines.length === 0) return null;

  return (
    <section
      aria-labelledby="summary-heading"
      className="rounded-2xl border border-line bg-white px-6 py-5 shadow-sm md:px-8 print:break-inside-avoid"
    >
      <h2
        id="summary-heading"
        className="flex items-center gap-2 text-sm font-bold text-ink"
      >
        <MedicalCross className="size-4 text-primary" aria-hidden />
        En resumen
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
            <span>
              {line.text}
              {line.cites.map(reference => (
                <Cite
                  key={reference.number}
                  reference={reference}
                  // A summary line spans claims, so it shows a Stance only when the Source took one on all of them.
                  stance={sharedStance(reference.source, claimCount)}
                />
              ))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
