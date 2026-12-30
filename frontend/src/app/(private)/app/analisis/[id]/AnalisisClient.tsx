'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AnalysisResult from '@/components/AnalysisResult';
import { ApiError } from '@/lib/apiClient';
import ConfirmDialog from '@/components/ConfirmDialog';
import ShareDialog from '@/components/ShareDialog';
import { SITE_CONFIG } from '@/config/site';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useAnalysisDeletion } from '@/hooks/useAnalysisDeletion';
import { useAnalysisReanalysis } from '@/hooks/useAnalysisReanalysis';
import { useAnalysisRetry } from '@/hooks/useAnalysisRetry';
import { useAnalysisShare } from '@/hooks/useAnalysisShare';
import { useCompletionNotification } from '@/hooks/useCompletionNotification';
import { useErrorMessage } from '@/hooks/useErrorMessage';
import { usePlan } from '@/hooks/usePlan';
import { usePlanFormat } from '@/hooks/usePlanFormat';
import UpgradePrompt from '@/components/UpgradePrompt';
import type { paths } from '@/types/api';

type AnalysisDetail =
  paths['/analysis/{analysis_id}']['get']['responses']['200']['content']['application/json'];
type AnalysisStatus =
  paths['/analysis/{analysis_id}/status']['get']['responses']['200']['content']['application/json'];

interface AnalisisClientProps {
  id: string;
  initialData: AnalysisDetail;
}

// An Analysis older than the Plan's History window, still stored but hidden.
export function HiddenAnalysis() {
  const t = useTranslations('analysis');
  const days = usePlan().limits?.history_days ?? null;
  return (
    <UpgradePrompt
      title={days === null ? t('hiddenTitle') : t('hiddenTitleDays', { days })}
      className="mx-auto w-full max-w-2xl py-12"
    >
      {days === null ? t('hiddenText') : t('hiddenTextDays', { days })}
    </UpgradePrompt>
  );
}

export default function AnalisisClient({
  id,
  initialData,
}: AnalisisClientProps) {
  const t = useTranslations('analysis');
  const tDeletion = useTranslations('deletion');
  const tReport = useTranslations('report');
  const errorMessage = useErrorMessage();
  const { formatDate } = usePlanFormat();
  const router = useRouter();
  const { limits, usage } = usePlan();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reanalyzeOpen, setReanalyzeOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const {
    remove: deleteAnalysis,
    isDeleting,
    error: deleteError,
    setError: setDeleteError,
  } = useAnalysisDeletion();
  const { retry, isRetrying, error: retryError } = useAnalysisRetry();
  const {
    reanalyze,
    isReanalyzing,
    error: reanalyzeError,
    setError: setReanalyzeError,
  } = useAnalysisReanalysis();
  const {
    createShare,
    removeShare,
    isSharing,
    error: shareError,
    setError: setShareError,
  } = useAnalysisShare();

  const {
    data,
    error: detailError,
    refetch,
  } = useApiQuery<AnalysisDetail>(`/analysis/${id}`, {
    fallbackData: initialData,
  });

  const detail = data ?? initialData;
  const isPending = detail.status === 'pending';

  // While still 'pending', only status and stage are polled every 2s, and the report is fetched once at the end.
  const {
    data: statusData,
    error: statusError,
    refetch: refetchStatus,
  } = useApiQuery<AnalysisStatus>(isPending ? `/analysis/${id}/status` : null, {
    refreshInterval: 2000,
    onSuccess: latest => {
      if (latest.status !== 'pending') void refetch();
    },
  });

  const current =
    isPending && statusData?.status === 'pending'
      ? { ...detail, stage: statusData.stage }
      : detail;
  const pollError = statusError ?? detailError;
  // A polling failure freezes the waiting screen, so surface the error.
  const pollErrorMessage =
    current.status === 'pending' && pollError
      ? pollError instanceof ApiError
        ? errorMessage(pollError)
        : t('pollError')
      : null;
  // Notify when the Analysis finishes with the tab in the background.
  useCompletionNotification(id, current.status);

  const isHidden =
    detailError instanceof ApiError && detailError.code === 'PLAN_REQUIRED';

  useEffect(() => {
    const tabTitle = isHidden
      ? null
      : current.status === 'pending'
        ? t('tabPending')
        : current.status === 'failed'
          ? t('tabFailed')
          : current.title;
    if (!tabTitle) return;
    const originalTitle = document.title;
    const ownTitle = `${tabTitle} | ${SITE_CONFIG.name}`;
    document.title = ownTitle;
    return () => {
      // The next route may already have set its own title, which must survive.
      if (document.title === ownTitle) document.title = originalTitle;
    };
  }, [isHidden, current.status, current.title, t]);

  // A Reanalyze uses one Allowance unit if it ends done, and the dialog says so.
  const usageText = !usage
    ? ''
    : usage.remaining === 0
      ? t('reanalyzeNoneLeft', { date: formatDate(usage.resets_at) })
      : t('reanalyzeUsesOne', { count: usage.remaining });
  const reanalyzeText = `${t('reanalyzeText')} ${usageText}`.trim();

  // origin is '' during SSR, and the dialog only renders after interaction (client).
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareToken = current.share_token ?? null;
  const shareUrl = shareToken ? `${origin}/r/${shareToken}` : null;

  const handleShareCreate = async () => {
    const token = await createShare(id);
    if (token) await refetch();
  };

  const handleShareRemove = async () => {
    const success = await removeShare(id);
    if (success) await refetch();
  };

  const handleShareOpen = () => {
    setShareError(null);
    setShareOpen(true);
  };

  const handleShareClose = () => {
    if (isSharing) return;
    setShareError(null);
    setShareOpen(false);
  };

  const handleRetry = async () => {
    const success = await retry(id);
    // Reopening returns the row to 'pending', so refetch to resume polling.
    if (success) await refetch();
  };

  const handleReanalyzeConfirm = async () => {
    const success = await reanalyze(id);
    // The row returns to 'pending', so close and refetch to resume polling.
    if (success) {
      setReanalyzeOpen(false);
      await refetch();
    }
  };

  const handleReanalyzeCancel = () => {
    if (isReanalyzing) return;
    setReanalyzeError(null);
    setReanalyzeOpen(false);
  };

  const handleDeleteConfirm = async () => {
    const success = await deleteAnalysis(id);
    // Once the row is deleted, go back to the History (the page unmounts).
    if (success) router.push('/app/historial');
  };

  const handleDeleteCancel = () => {
    if (isDeleting) return;
    setDeleteError(null);
    setConfirmOpen(false);
  };

  const reportActions = {
    onShare: handleShareOpen,
    onReanalyze: () => {
      setReanalyzeError(null);
      setReanalyzeOpen(true);
    },
    onDelete: () => {
      setDeleteError(null);
      setConfirmOpen(true);
    },
  };

  // The Plan dropped to Free with the report open and the Analysis fell outside its window.
  if (isHidden) return <HiddenAnalysis />;

  return (
    <>
      <AnalysisResult
        result={current}
        pdfLocked={limits?.pdf === false}
        reportActions={reportActions}
        onRetry={handleRetry}
        isRetrying={isRetrying}
        retryError={retryError}
        pollError={pollErrorMessage}
        onRetryPoll={refetchStatus}
      />

      <ConfirmDialog
        open={confirmOpen}
        title={tDeletion('title')}
        description={t('irreversible')}
        isConfirming={isDeleting}
        errorMessage={deleteError}
        onConfirm={handleDeleteConfirm}
        onCancel={handleDeleteCancel}
      />

      <ConfirmDialog
        open={reanalyzeOpen}
        title={t('reanalyzeTitle')}
        description={reanalyzeText}
        confirmDisabled={usage?.remaining === 0}
        confirmLabel={tReport('reanalyze')}
        isConfirming={isReanalyzing}
        errorMessage={reanalyzeError}
        onConfirm={handleReanalyzeConfirm}
        onCancel={handleReanalyzeCancel}
      />

      <ShareDialog
        open={shareOpen}
        reportTitle={current.title || tReport('resultTitle')}
        shareUrl={shareUrl}
        isSharing={isSharing}
        error={shareError}
        onCreate={handleShareCreate}
        onRemove={handleShareRemove}
        onClose={handleShareClose}
        locked={limits?.share === false}
      />
    </>
  );
}
