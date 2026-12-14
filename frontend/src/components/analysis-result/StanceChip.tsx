import { getStanceInfo } from './format';

export default function StanceChip({
  stance,
  className = '',
}: {
  stance?: string | null;
  className?: string;
}) {
  const info = getStanceInfo(stance);
  if (!info) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-2xs font-bold tracking-wide uppercase ${info.className} ${className}`}
    >
      <info.Icon className="size-3" aria-hidden />
      {info.text}
    </span>
  );
}
