import { useFormatter, useTranslations } from 'next-intl';

import WarningIcon from '@/assets/Warning';
import Button from '@/components/Button';
import { useViewerTimeZone } from '@/hooks/useViewerTimeZone';
import type { components } from '@/types/api';

interface PreviousAnalysisNoticeProps {
  previous: components['schemas']['PreviousAnalysis'];
  isLoading: boolean;
  onAnalyzeAgain: () => void;
}

// Says that this content already has an Analysis, linking to it and letting the user submit it anyway.
export default function PreviousAnalysisNotice({
  previous,
  isLoading,
  onAnalyzeAgain,
}: PreviousAnalysisNoticeProps) {
  const t = useTranslations('analysis');
  const format = useFormatter();
  const timeZone = useViewerTimeZone();
  const isDone = previous.status === 'done';
  const date = format.dateTime(new Date(previous.created_at), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone,
  });

  return (
    <div
      role="alert"
      className="mt-4 rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning-ink"
    >
      <div className="flex items-start gap-2">
        <WarningIcon className="size-5 shrink-0" />
        <p className="font-semibold">
          {isDone ? t('previousDone', { date }) : t('previousPending')}
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 pl-7">
        <Button href={`/app/analisis/${previous.analysis_id}`}>
          {isDone ? t('previousView') : t('previousViewPending')}
        </Button>
        <Button variant="soft" disabled={isLoading} onClick={onAnalyzeAgain}>
          {t('previousAgain')}
        </Button>
      </div>
    </div>
  );
}
