import UploadIcon from '@/assets/Upload';
import ActionsMenu, { type MenuAction } from './ActionsMenu';

// Pulls a bar out to the edges of the app page's padding (px-4 py-8 md:py-10), shared with the loading skeleton.
export const PAGE_BLEED = '-mx-4 -mt-8 px-4 md:-mt-10 md:px-6';

// Thin bar over the report with its title, its actions under a chevron and, for the owner, sharing.
export default function ReportTitleBar({
  title,
  actions,
  onShare,
  bleed = false,
}: {
  title: string;
  actions: MenuAction[];
  onShare?: () => void;
  bleed?: boolean;
}) {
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
        <h1
          className="truncate text-base font-semibold tracking-tight text-ink"
          title={title}
        >
          {title}
        </h1>
      </ActionsMenu>
      {onShare && (
        <button
          type="button"
          onClick={onShare}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-body transition hover:bg-surface hover:text-ink focus:ring-2 focus:ring-primary/20 focus:outline-none print:hidden"
        >
          <UploadIcon className="size-4" aria-hidden />
          Compartir
        </button>
      )}
    </header>
  );
}
