import { useTranslations } from 'next-intl';
import UploadIcon from '@/assets/Upload';
import ActionsMenu, { type MenuAction } from './ActionsMenu';
import AnalyzedDate from './AnalyzedDate';

// Pulls a bar out to the edges of the app page's padding (px-4 py-8 md:py-10), shared with the loading skeleton.
export const PAGE_BLEED = '-mx-4 -mt-8 px-4 md:-mt-10 md:px-6';

// Thin bar over the report with its title, its actions under a chevron and, for the owner, sharing.
export default function ReportTitleBar({
  title,
  titleLevel: Title = 'h1',
  actions,
  onShare,
  bleed = false,
  completedAt,
}: {
  title: string;
  titleLevel?: 'h1' | 'h2';
  actions: MenuAction[];
  onShare?: () => void;
  bleed?: boolean;
  completedAt?: string | null;
}) {
  const t = useTranslations('report');
  return (
    <header
      // The owner's page has nothing above the report, so its bar runs to the edges of the page padding; a public one keeps to the report's width.
      className={`flex items-center justify-between gap-4 border-b border-line py-2 ${
        bleed
          ? `${PAGE_BLEED} print:mx-0 print:mt-0 print:px-0`
          : 'mx-auto w-full max-w-4xl'
      }`}
    >
      <ActionsMenu actions={actions}>
        {/* Below sm the date drops to its own line, so the title keeps its room. */}
        <div className="flex min-w-0 flex-col sm:flex-row sm:items-baseline sm:gap-1.5">
          <Title
            className="truncate text-base font-semibold tracking-tight text-ink"
            title={title}
          >
            {title}
          </Title>
          <AnalyzedDate at={completedAt} />
        </div>
      </ActionsMenu>
      {onShare && (
        <button
          type="button"
          onClick={onShare}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-body transition hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary print:hidden"
        >
          <UploadIcon className="size-4" aria-hidden />
          {t('share')}
        </button>
      )}
    </header>
  );
}
