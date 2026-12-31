import { useTranslations } from 'next-intl';
import DocumentIcon from '@/assets/Document';
import GlobeIcon from '@/assets/Globe';
import TypeIcon from '@/assets/Type';
import Bar from '@/components/analysis-result/Bar';
import DashboardCard from './DashboardCard';
import type { DashboardPayload } from './types';

const SOURCE_ICON = { text: TypeIcon, url: GlobeIcon, file: DocumentIcon };

export default function SourcesCard({
  items,
}: {
  items: DashboardPayload['source_breakdown'];
}) {
  const t = useTranslations('dashboard');
  const tType = useTranslations('analysis.type');
  const total = items.reduce((sum, item) => sum + item.total, 0) || 1;

  return (
    <DashboardCard title={t('sources')}>
      <ul className="divide-y divide-line px-5 pb-3">
        {items.map(item => {
          const Icon = SOURCE_ICON[item.source_type];
          return (
            <li
              key={item.source_type}
              className="flex items-center gap-3 py-2.5 text-sm"
            >
              <Icon className="size-4 shrink-0 text-faint" aria-hidden />
              <span className="w-16 shrink-0 font-semibold text-body">
                {tType(item.source_type)}
              </span>
              <Bar
                percent={(item.total / total) * 100}
                track="h-1.5 flex-1 bg-line"
                fill="bg-primary"
              />
              <span className="min-w-6 text-right font-bold text-ink tabular-nums">
                {item.total}
              </span>
            </li>
          );
        })}
      </ul>
    </DashboardCard>
  );
}
