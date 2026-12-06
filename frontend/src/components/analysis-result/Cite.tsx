import type { NumberedSource } from '@/lib/evidence';

// Superscript number that cites a Source and jumps to its reference.
export default function Cite({ reference }: { reference: NumberedSource }) {
  const { source, number } = reference;
  const label = `Fuente ${number}: ${[source.source ?? source.title, source.year].filter(Boolean).join(', ')}`;

  return (
    <sup className="ml-0.5">
      <a
        href={`#ref-${number}`}
        aria-label={label}
        title={label}
        className="inline-grid h-4 min-w-4 place-items-center rounded bg-primary-soft px-1 text-2xs leading-none font-bold text-primary-strong no-underline transition hover:bg-primary hover:text-white focus:ring-2 focus:ring-primary/30 focus:outline-none"
      >
        {number}
      </a>
    </sup>
  );
}
