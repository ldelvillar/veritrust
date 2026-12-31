import { useFormatter, useNow, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useCallback, useState } from 'react';
import Spinner from '@/assets/Spinner';
import { useViewerTimeZone } from '@/hooks/useViewerTimeZone';
import ChevronDownIcon from '@/assets/ChevronDown';
import DotsIcon from '@/assets/Dots';
import Warning from '@/assets/Warning';
import ThumbtackIcon from '@/assets/Thumbtack';
import Trash from '@/assets/Trash';
import Magnifier from '@/assets/Magnifier';
import FunnelIcon from '@/assets/Funnel';
import TypeIcon from '@/assets/Type';
import DocumentIcon from '@/assets/Document';
import GlobeIcon from '@/assets/Globe';
import RefreshIcon from '@/assets/Refresh';
import AnalysisMenu from '@/components/AnalysisMenu';
import Button from '@/components/Button';
import {
  formatCoverage,
  getAnalysisTitle,
  getStatusKey,
  VERDICT_META,
  type AnalysisStatusKey,
} from '@/components/analysis-result/format';
import HistoryStatePanel from './HistoryStatePanel';
import { SkeletonRows } from './HistorySkeleton';
import type { Translator } from '@/i18n/translator';
import type { HistoryItem } from '@/lib/historyQuery';

interface HistoryResultsTableProps {
  history: HistoryItem[];
  totalCount: number;
  currentPage: number;
  pageSize: number;
  isLoading: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onPageChange: (page: number) => void;
  onDelete: (item: HistoryItem) => void;
  deletingId?: string | null;
  onTogglePin: (item: HistoryItem) => void;
  pinningIds?: ReadonlySet<string>;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

const TYPE_ICON = {
  text: TypeIcon,
  url: GlobeIcon,
  file: DocumentIcon,
} as const;

const STATUS_PILL = {
  pending: 'bg-primary-soft text-primary',
  failed_no_claims: 'bg-surface text-muted',
  failed: 'bg-danger-soft text-danger-ink',
} as const satisfies Record<AnalysisStatusKey, string>;

const RING_STROKE = {
  real: 'stroke-verdict-real',
  uncertain: 'stroke-verdict-uncertain',
  mixed: 'stroke-verdict-mixed',
  fake: 'stroke-verdict-fake',
} as const satisfies Record<HistoryItem['verdict'], string>;

function getSource(
  item: HistoryItem,
  t: Translator<'history'>,
  linkLabel: string
): string {
  if (item.source_type === 'file')
    return item.file_filename ?? t('source.file');
  if (item.source_type === 'text') return t('source.text');
  if (!item.input_url) return linkLabel;
  try {
    return new URL(item.input_url).hostname;
  } catch {
    return linkLabel;
  }
}

// Credibility as a ring coloured by the Verdict, or the state of an Analysis without one.
function RowFigure({ item }: { item: HistoryItem }) {
  const t = useTranslations('history');
  const statusKey = getStatusKey(item);

  if (statusKey === 'pending') {
    return (
      <div className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
        <Spinner className="size-4 animate-spin" />
      </div>
    );
  }
  if (statusKey) {
    return (
      <div
        className={`grid size-10 shrink-0 place-items-center rounded-full ${STATUS_PILL[statusKey]}`}
      >
        <Warning className="size-4.5" aria-hidden />
      </div>
    );
  }

  const score = item.credibility ?? null;
  const circumference = 2 * Math.PI * 20;
  return (
    <div
      className="relative grid size-10 shrink-0 place-items-center"
      role={score !== null ? 'img' : undefined}
      aria-label={score !== null ? t('credibility', { score }) : undefined}
      aria-hidden={score === null || undefined}
    >
      <svg
        viewBox="0 0 48 48"
        className="absolute inset-0 size-full"
        fill="none"
        strokeWidth="4"
        aria-hidden
      >
        <circle cx="24" cy="24" r="20" className="stroke-line" />
        {score !== null && (
          <circle
            cx="24"
            cy="24"
            r="20"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - score / 100)}
            transform="rotate(-90 24 24)"
            className={RING_STROKE[item.verdict]}
          />
        )}
      </svg>
      <span
        className={`text-xs font-bold tabular-nums ${VERDICT_META[item.verdict].ink}`}
      >
        {score ?? '—'}
      </span>
    </div>
  );
}

function MetaDot() {
  return (
    <span
      className="hidden size-0.75 shrink-0 rounded-full bg-faint lg:block"
      aria-hidden
    />
  );
}

interface HistoryRowProps {
  item: HistoryItem;
  isDeleting: boolean;
  isPinning: boolean;
  onDelete: (item: HistoryItem) => void;
  onTogglePin: (item: HistoryItem) => void;
}

function HistoryRow({
  item,
  isDeleting,
  isPinning,
  onDelete,
  onTogglePin,
}: HistoryRowProps) {
  const t = useTranslations('history');
  const tType = useTranslations('analysis.type');
  const tStatus = useTranslations('status');
  const tVerdict = useTranslations('verdict');
  const tReport = useTranslations('report');
  const tSidebar = useTranslations('sidebar');
  const format = useFormatter();
  const timeZone = useViewerTimeZone();
  const now = useNow();
  const [menuAnchor, setMenuAnchor] = useState<HTMLButtonElement | null>(null);

  const closeMenu = useCallback(
    (refocus: boolean) => {
      if (refocus) menuAnchor?.focus();
      setMenuAnchor(null);
    },
    [menuAnchor]
  );

  const togglePin = () => {
    if (!isPinning) onTogglePin(item);
  };

  const title = getAnalysisTitle(item, tReport('untitled'));
  const statusKey = getStatusKey(item);
  const SourceIcon = TYPE_ICON[item.source_type];
  const yearOf = (day: Date) =>
    format.dateTime(day, { year: 'numeric', timeZone });
  const createdAt = new Date(item.created_at);
  const date = format.dateTime(createdAt, {
    day: 'numeric',
    month: 'short',
    year: yearOf(createdAt) === yearOf(now) ? undefined : 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  });

  return (
    <li className="relative flex items-center gap-4 px-4 py-3 transition-colors duration-150 hover:bg-surface-subtle lg:py-2.5 lg:pr-3 lg:pl-5">
      <RowFigure item={item} />

      <div className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1.5 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-4 lg:gap-y-0.5">
        {/* The link's box covers the whole row, and the row's buttons sit above it. */}
        <Link
          href={`/app/analisis/${item.analysis_id}`}
          title={title}
          className="col-span-2 line-clamp-2 text-base leading-snug font-semibold text-ink after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:col-span-1 lg:block lg:truncate lg:leading-normal"
        >
          {title}
        </Link>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap lg:col-start-2 lg:row-span-2 lg:row-start-1 ${
            statusKey ? STATUS_PILL[statusKey] : VERDICT_META[item.verdict].pill
          }`}
        >
          <span className="size-1.75 rounded-full bg-current" aria-hidden />
          {statusKey ? tStatus(statusKey) : tVerdict(item.verdict)}
        </span>

        <div className="flex min-w-0 items-center gap-2 text-xs font-medium whitespace-nowrap text-muted lg:col-start-1 lg:row-start-2">
          <span className="hidden min-w-0 items-center gap-1.5 lg:flex">
            <SourceIcon className="size-3.5 shrink-0 text-faint" aria-hidden />
            <span className="truncate">{getSource(item, t, tType('url'))}</span>
          </span>
          <MetaDot />
          <span className="truncate lg:shrink-0">{date}</span>
          {statusKey === 'pending' && item.stage && (
            <>
              <MetaDot />
              <span className="hidden shrink-0 font-semibold text-primary lg:inline">
                {t(`stage.${item.stage}`)}
              </span>
            </>
          )}
          {!statusKey && item.evidence_coverage != null && (
            <>
              <MetaDot />
              <span className="hidden shrink-0 lg:inline">
                {t('coverage', {
                  percent: formatCoverage(item.evidence_coverage),
                })}
              </span>
            </>
          )}
          {item.origin === 'mcp' && (
            <span className="hidden shrink-0 rounded-full bg-primary-soft px-2 font-semibold text-primary lg:inline">
              MCP
            </span>
          )}
          {item.share_token && (
            <span className="hidden shrink-0 rounded-full bg-primary-soft px-2 font-semibold text-primary lg:inline">
              {t('shared')}
            </span>
          )}
          {item.pinned && (
            <ThumbtackIcon
              className="size-3.5 shrink-0 text-primary lg:hidden"
              aria-hidden
            />
          )}
        </div>
      </div>

      <div className="relative hidden shrink-0 items-center lg:flex">
        <button
          type="button"
          onClick={togglePin}
          disabled={isDeleting}
          aria-disabled={isPinning || undefined}
          aria-label={item.pinned ? t('unpinAnalysis') : t('pinAnalysis')}
          title={item.pinned ? tSidebar('unpin') : tSidebar('pin')}
          className={`grid size-9 place-items-center rounded-lg border transition-colors duration-150 hover:bg-primary-soft hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-wait aria-disabled:opacity-50 ${
            item.pinned
              ? 'border-primary bg-primary-soft text-primary-strong'
              : 'border-transparent text-muted'
          }`}
        >
          <ThumbtackIcon className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(item)}
          disabled={isDeleting}
          aria-label={t('deleteAnalysis')}
          title={tReport('delete')}
          className="grid size-9 place-items-center rounded-lg text-muted transition-colors duration-150 hover:bg-danger-soft hover:text-danger-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger-ink disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isDeleting ? (
            <Spinner className="size-4 animate-spin text-danger" />
          ) : (
            <Trash className="size-4" />
          )}
        </button>
      </div>

      <button
        type="button"
        aria-label={tSidebar('moreActions', { title })}
        aria-haspopup="menu"
        aria-expanded={menuAnchor !== null}
        disabled={isDeleting}
        onClick={event => {
          const button = event.currentTarget;
          setMenuAnchor(current => (current ? null : button));
        }}
        className="relative -mr-2 grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors duration-150 hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 lg:hidden"
      >
        {isDeleting ? (
          <Spinner className="size-4 animate-spin text-danger" />
        ) : (
          <DotsIcon className="size-4" />
        )}
      </button>
      {menuAnchor && (
        <AnalysisMenu
          item={item}
          title={title}
          anchor={menuAnchor}
          actions={{ onPin: togglePin, onDelete }}
          onClose={closeMenu}
        />
      )}
    </li>
  );
}

const PAGE_BUTTON =
  'inline-grid h-9 min-w-9 place-items-center rounded-lg px-2 text-sm font-semibold tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-4';

function getVisiblePages(current: number, total: number, max = 5): number[] {
  if (total <= max) return Array.from({ length: total }, (_, i) => i + 1);
  const half = Math.floor(max / 2);
  let start = Math.max(1, current - half);
  const end = Math.min(total, start + max - 1);
  if (end - start + 1 < max) start = Math.max(1, end - max + 1);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

export default function HistoryResultsTable({
  history,
  totalCount,
  currentPage,
  pageSize,
  isLoading,
  errorMessage,
  onRetry,
  onPageChange,
  onDelete,
  deletingId,
  onTogglePin,
  pinningIds,
  hasActiveFilters,
  onClearFilters,
}: HistoryResultsTableProps) {
  const t = useTranslations('history');
  const tCommon = useTranslations('common');
  const tNotFound = useTranslations('appNotFound');

  // Matches on other pages, so this page was emptied by a delete, an unpin or a stale link.
  if (!isLoading && !errorMessage && history.length === 0 && totalCount > 0) {
    return (
      <div className="rounded-2xl border border-line bg-card shadow-sm">
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <h3 className="text-lg font-bold tracking-tight text-ink">
            {t('pageEmpty')}
          </h3>
          <p className="mt-1.5 max-w-sm text-sm font-medium text-muted">
            {hasActiveFilters ? t('pageEmptyMatching') : t('pageEmptyText')}
          </p>
          <Button
            variant="soft"
            onClick={() => onPageChange(Math.ceil(totalCount / pageSize))}
            className="mt-4.5"
          >
            {t('lastPage')}
          </Button>
        </div>
      </div>
    );
  }

  if (!isLoading && !errorMessage && history.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-card shadow-sm">
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="flex size-15 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            {hasActiveFilters ? (
              <FunnelIcon className="size-7" />
            ) : (
              <Magnifier className="size-7" />
            )}
          </div>
          <h3 className="mt-4.5 text-lg font-bold tracking-tight text-ink">
            {hasActiveFilters ? t('noResults') : t('emptyTitle')}
          </h3>
          <p className="mt-1.5 max-w-sm text-sm font-medium text-muted">
            {hasActiveFilters ? t('noResultsText') : t('emptyText')}
          </p>
          {hasActiveFilters ? (
            <Button variant="soft" onClick={onClearFilters} className="mt-4.5">
              {t('clearFilters')}
            </Button>
          ) : (
            <Button href="/app/analisis" className="mt-4.5">
              {tNotFound('analyze')}
            </Button>
          )}
        </div>
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(Math.max(currentPage, 1), totalPages);
  const startRecord = totalCount === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endRecord =
    totalCount === 0 ? 0 : Math.min(safePage * pageSize, totalCount);
  const visiblePages = getVisiblePages(safePage, totalPages);

  return (
    <div className="flex flex-col gap-3">
      {isLoading ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.75 text-sm font-semibold text-muted">
            <span
              className="size-4.5 shrink-0 animate-spin rounded-full border-[2.5px] border-primary/20 border-t-primary"
              aria-hidden
            />
            <span>{t('loadingAnalyses')}</span>
          </div>
          <SkeletonRows count={6} />
        </div>
      ) : errorMessage ? (
        <HistoryStatePanel
          variant="red"
          icon={<Warning className="size-9.5" />}
          eyebrow={t('errorEyebrow')}
          title={t('errorTitle')}
          lead={t.rich('errorLead', {
            b: chunks => <b className="font-bold text-body">{chunks}</b>,
          })}
          actions={
            onRetry && (
              <Button onClick={onRetry} size="lg">
                <RefreshIcon className="size-4.5" aria-hidden />
                {tCommon('retry')}
              </Button>
            )
          }
          footer={
            <div className="relative mt-8 inline-flex max-w-full items-center gap-2.5 rounded-lg border border-line bg-surface-subtle px-3.5 py-2.5 font-mono text-xs text-faint">
              <span
                className="size-1.75 shrink-0 rounded-full bg-danger"
                aria-hidden
              />
              <span className="truncate">{errorMessage}</span>
            </div>
          }
        />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
          {history.map(item => (
            <HistoryRow
              key={item.analysis_id}
              item={item}
              isDeleting={deletingId === item.analysis_id}
              isPinning={pinningIds?.has(item.analysis_id) ?? false}
              onDelete={onDelete}
              onTogglePin={onTogglePin}
            />
          ))}
        </ul>
      )}

      {!isLoading && !errorMessage && (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-muted">
            {t('showing', {
              from: startRecord,
              to: endRecord,
              total: totalCount,
            })}
          </p>

          <nav aria-label={t('pagination')} className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onPageChange(safePage - 1)}
              disabled={safePage === 1}
              aria-label={t('previousPage')}
              className={`${PAGE_BUTTON} text-muted enabled:hover:bg-surface enabled:hover:text-ink`}
            >
              <ChevronDownIcon className="rotate-90" aria-hidden />
            </button>

            {visiblePages.map(page => {
              const isActive = page === safePage;
              return (
                <button
                  key={page}
                  type="button"
                  onClick={() => onPageChange(page)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`${PAGE_BUTTON} ${
                    isActive
                      ? 'bg-primary-fill text-white'
                      : 'text-body hover:bg-surface hover:text-ink'
                  }`}
                >
                  {page}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => onPageChange(safePage + 1)}
              disabled={safePage === totalPages}
              aria-label={t('nextPage')}
              className={`${PAGE_BUTTON} text-muted enabled:hover:bg-surface enabled:hover:text-ink`}
            >
              <ChevronDownIcon className="-rotate-90" aria-hidden />
            </button>
          </nav>
        </div>
      )}
    </div>
  );
}
