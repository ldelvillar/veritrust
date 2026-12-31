'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useMemo, useState } from 'react';
import Spinner from '@/assets/Spinner';
import DownloadIcon from '@/assets/Download';
import CrossIcon from '@/assets/Cross';
import DocumentIcon from '@/assets/Document';
import PlusBoxIcon from '@/assets/PlusBox';
import HistoryIcon from '@/assets/History';
import HistoryResultsTable from './_components/HistoryResultsTable';
import HistoryStatePanel from './_components/HistoryStatePanel';
import HistoryToolbar from './_components/HistoryToolbar';
import VerdictFilterBar from './_components/VerdictFilterBar';
import Button from '@/components/Button';
import ConfirmDialog from '@/components/ConfirmDialog';
import PageHeader from '@/components/PageHeader';
import UpgradePrompt, { ProLockedButton } from '@/components/UpgradePrompt';
import { useErrorMessage } from '@/hooks/useErrorMessage';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useAnalysisDeletion } from '@/hooks/useAnalysisDeletion';
import { useHistoryExport } from '@/hooks/useHistoryExport';
import { useAnalysisPin } from '@/hooks/useAnalysisPin';
import { useHistoryFilters } from '@/hooks/useHistoryFilters';
import { usePlan } from '@/hooks/usePlan';
import {
  PAGE_SIZE,
  isExportable,
  type HistoryItem,
  type HistoryPayload,
} from '@/lib/historyQuery';

interface HistorialClientProps {
  initialData: HistoryPayload;
}

export default function HistorialClient({ initialData }: HistorialClientProps) {
  const t = useTranslations('history');
  const tDeletion = useTranslations('deletion');
  const tSidebar = useTranslations('sidebar');
  const tAnalysis = useTranslations('analysis');
  const errorMessage = useErrorMessage();
  const { limits } = usePlan();
  const toolsLocked = limits?.history_tools === false;
  const exportLocked = limits?.csv_export === false;
  const historyDays = limits?.history_days ?? null;

  const {
    searchQuery,
    sourceTypeFilter,
    verdictFilter,
    statusFilter,
    dateRangeFilter,
    pinnedFilter,
    sortOrder,
    currentPage,
    path,
    exportPath,
    isInitialQuery,
    hasActiveFilters,
    setSearchQuery,
    setSourceType,
    setVerdict,
    setStatus,
    setDateRange,
    setPinned,
    setSort,
    setPage,
    clearFilters,
  } = useHistoryFilters(toolsLocked);

  const [pendingDelete, setPendingDelete] = useState<HistoryItem | null>(null);
  const [pinningIds, setPinningIds] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const {
    setPinned: setItemPinned,
    error: pinError,
    setError: setPinError,
  } = useAnalysisPin();

  const {
    runExport,
    isExporting,
    error: exportError,
  } = useHistoryExport(exportPath);

  const {
    remove: deleteAnalysis,
    isDeleting,
    error: deleteError,
    setError: setDeleteError,
  } = useAnalysisDeletion();

  const {
    data,
    isLoading,
    error: fetchError,
    refetch: fetchHistory,
  } = useApiQuery<HistoryPayload>(path, {
    fallbackData: isInitialQuery ? initialData : undefined,
    // While analyses are pending, refresh so they turn done or failed on their own.
    refreshInterval: latest =>
      latest?.items?.some(item => item.status === 'pending') ? 5000 : 0,
  });

  const history = useMemo<HistoryItem[]>(
    () => (Array.isArray(data?.items) ? data.items : []),
    [data]
  );
  const totalCount =
    typeof data?.count === 'number' ? data.count : history.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const effectivePage = Math.min(currentPage, totalPages);

  const handleDeleteRequest = useCallback(
    (item: HistoryItem) => {
      setDeleteError(null);
      setPendingDelete(item);
    },
    [setDeleteError]
  );

  const handleDeleteCancel = useCallback(() => {
    if (isDeleting) return;
    setDeleteError(null);
    setPendingDelete(null);
  }, [isDeleting, setDeleteError]);

  const handleDeleteConfirm = useCallback(async () => {
    if (!pendingDelete) return;
    const wasLastOnPage = history.length === 1;
    const success = await deleteAnalysis(pendingDelete.analysis_id);
    if (!success) return;
    setPendingDelete(null);
    // useAnalysisDeletion already refreshes the current page, so only step back if it became empty.
    if (wasLastOnPage && currentPage > 1) setPage(currentPage - 1);
  }, [pendingDelete, history.length, deleteAnalysis, currentPage, setPage]);

  // A pin error belongs to the results it happened on, so a new query clears it.
  const [pinErrorPath, setPinErrorPath] = useState(path);
  if (pinErrorPath !== path) {
    setPinErrorPath(path);
    setPinError(null);
  }

  const handleTogglePin = useCallback(
    async (item: HistoryItem) => {
      const id = item.analysis_id;
      setPinningIds(ids => new Set(ids).add(id));
      await setItemPinned(id, !item.pinned);
      setPinningIds(ids => {
        const next = new Set(ids);
        next.delete(id);
        return next;
      });
    },
    [setItemPinned]
  );

  // The backend's verdict Facet, independent of the page and of the Verdict filter itself.
  const verdictFacets = data?.verdict_counts ?? null;
  const canExport = isExportable(statusFilter);

  // Analyses older than the Plan's window are still stored, so the notice shows even with an empty list.
  const windowNote =
    historyDays !== null ? (
      <UpgradePrompt variant="inline" className="mb-4">
        {t('windowNote', { days: historyDays })}
      </UpgradePrompt>
    ) : null;

  // First time (no analyses or filters), a welcome panel instead of an empty table.
  const isFirstTimeEmpty =
    totalCount === 0 && !hasActiveFilters && !fetchError && !isLoading;

  if (isFirstTimeEmpty) {
    return (
      <>
        <div className="mb-6">
          <PageHeader
            eyebrow={t('eyebrow')}
            title={t('title')}
            subtitle={t('subtitle')}
            actions={
              <Button href="/app/analisis">
                <PlusBoxIcon className="size-4.5" aria-hidden />
                {tSidebar('new')}
              </Button>
            }
          />
        </div>
        <HistoryStatePanel
          variant="violet"
          icon={<HistoryIcon className="size-9.5" />}
          eyebrow={t('emptyEyebrow')}
          title={t('emptyTitle')}
          lead={t('emptyLead')}
          actions={
            <>
              <Button href="/app/analisis" size="lg">
                <PlusBoxIcon className="size-4.5" aria-hidden />
                {t('analyzeFirst')}
              </Button>
              <Button href="/ejemplo" variant="soft" size="lg" target="_blank">
                <DocumentIcon className="size-4.5" aria-hidden />
                {t('seeSample')}
              </Button>
            </>
          }
        />
        {windowNote && <div className="mt-5">{windowNote}</div>}
      </>
    );
  }

  return (
    <>
      <div className="mb-6">
        <PageHeader
          eyebrow={t('eyebrow')}
          title={t('title')}
          subtitle={t('subtitle')}
          actions={
            <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
              <div className="flex flex-1 flex-col items-end gap-1 sm:flex-none">
                {exportLocked ? (
                  <ProLockedButton
                    title={t('exportLocked')}
                    className="w-full sm:w-auto"
                  >
                    {t('export')}
                  </ProLockedButton>
                ) : (
                  <Button
                    variant="soft"
                    onClick={runExport}
                    disabled={isExporting || totalCount === 0 || !canExport}
                    aria-busy={isExporting}
                    className="w-full sm:w-auto"
                  >
                    {isExporting ? (
                      <Spinner className="size-4 animate-spin" />
                    ) : (
                      <DownloadIcon className="size-4" aria-hidden />
                    )}
                    {isExporting ? t('exporting') : t('export')}
                  </Button>
                )}
                {exportError ? (
                  <p
                    role="alert"
                    className="text-xs font-semibold text-danger-ink"
                  >
                    {exportError}
                  </p>
                ) : !canExport ? (
                  <p className="text-xs font-semibold text-muted">
                    {t('exportOnlyDone')}
                  </p>
                ) : null}
              </div>
              <Button href="/app/analisis" className="flex-1 sm:flex-none">
                <PlusBoxIcon className="size-4.5" aria-hidden />
                {tSidebar('new')}
              </Button>
            </div>
          }
        />
      </div>

      {windowNote}

      <VerdictFilterBar
        value={verdictFilter}
        counts={verdictFacets}
        onChange={setVerdict}
        disabled={toolsLocked}
      />

      <HistoryToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sourceTypeFilter={sourceTypeFilter}
        onSourceTypeChange={setSourceType}
        statusFilter={statusFilter}
        onStatusChange={setStatus}
        dateRangeFilter={dateRangeFilter}
        onDateRangeChange={setDateRange}
        pinnedFilter={pinnedFilter}
        onPinnedChange={setPinned}
        sortOrder={sortOrder}
        onSortChange={setSort}
        disabled={toolsLocked}
      />

      {hasActiveFilters && (
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3.5">
          <p className="text-sm font-semibold text-muted">
            {fetchError || isLoading
              ? null
              : totalCount > 0
                ? t.rich('countMatching', {
                    count: totalCount,
                    b: chunks => <b className="font-bold text-ink">{chunks}</b>,
                  })
                : t('noneMatch')}
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1.75 rounded-lg bg-primary/8 px-3 py-1.5 text-sm font-semibold text-primary transition-colors duration-150 hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <CrossIcon className="size-3.5" aria-hidden />
            {t('clearFilters')}
          </button>
        </div>
      )}

      {pinError && (
        <p role="alert" className="mb-3 text-sm font-semibold text-danger-ink">
          {pinError}
        </p>
      )}

      <HistoryResultsTable
        history={history}
        totalCount={totalCount}
        currentPage={effectivePage}
        pageSize={PAGE_SIZE}
        isLoading={isLoading}
        errorMessage={fetchError ? errorMessage(fetchError) : null}
        onRetry={fetchHistory}
        onPageChange={setPage}
        onDelete={handleDeleteRequest}
        onTogglePin={item => void handleTogglePin(item)}
        pinningIds={pinningIds}
        deletingId={isDeleting ? (pendingDelete?.analysis_id ?? null) : null}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearFilters}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title={tDeletion('title')}
        description={tAnalysis('irreversible')}
        isConfirming={isDeleting}
        errorMessage={deleteError}
        onConfirm={handleDeleteConfirm}
        onCancel={handleDeleteCancel}
      />
    </>
  );
}
