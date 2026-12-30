import { useTranslations } from 'next-intl';
import BookIcon from '@/assets/Book';
import ShieldIcon from '@/assets/Shield';
import SourceRow from './SourceRow';
import type { NumberedSource } from '@/lib/evidence';

export default function SourcesCard({
  sources,
  title,
  caption,
}: {
  sources: NumberedSource[];
  title: string;
  caption: string;
}) {
  const t = useTranslations('report');
  return (
    <div className="rounded-xl border border-line bg-card p-6 shadow-sm">
      <h3 className="flex items-center gap-2 text-base font-bold text-ink">
        <BookIcon className="size-4.5 text-primary" />
        {title}
      </h3>
      <p className="mt-1 mb-4 text-sm leading-relaxed text-muted">{caption}</p>

      <ul className="divide-y divide-line">
        {sources.map(({ source, number }) => (
          <SourceRow key={number} source={source} number={number} />
        ))}
      </ul>

      <p className="mt-4 flex items-center gap-2 text-xs leading-relaxed text-faint">
        <ShieldIcon className="size-3.5 shrink-0" />
        {t('sourcesNote')}
      </p>
    </div>
  );
}
