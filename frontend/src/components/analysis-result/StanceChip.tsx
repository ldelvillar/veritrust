import { useTranslations } from 'next-intl';
import { getStanceInfo } from './format';

export default function StanceChip({
  stance,
  className = '',
}: {
  stance?: string | null;
  className?: string;
}) {
  const t = useTranslations('report.stance');
  const info = getStanceInfo(stance);
  if (!info) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold tracking-wide uppercase ${info.className} ${className}`}
    >
      <info.Icon className="size-3" aria-hidden />
      {t(info.key)}
    </span>
  );
}
