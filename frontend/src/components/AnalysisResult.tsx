'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useViewerTimeZone } from '@/hooks/useViewerTimeZone';
import DownloadIcon from '@/assets/Download';
import LockIcon from '@/assets/Lock';
import RefreshIcon from '@/assets/Refresh';
import TrashIcon from '@/assets/Trash';
import { annotate } from '@/lib/claimSpans';
import { UPGRADE_HREF } from '@/lib/plan';
import {
  citedReferences,
  groupSourcesByClaim,
  numberEvidence,
} from '@/lib/evidence';
import Button from './Button';
import PendingAnalysis from './PendingAnalysis';
import { type MenuAction } from './analysis-result/ActionsMenu';
import AnalyzedContent from './analysis-result/AnalyzedContent';
import ClaimsEvidence from './analysis-result/ClaimsEvidence';
import Disclaimer from './analysis-result/Disclaimer';
import FailedView from './analysis-result/FailedView';
import FeedbackCard from './analysis-result/FeedbackCard';
import PrintFooter from './analysis-result/PrintFooter';
import PrintHeader from './analysis-result/PrintHeader';
import References from './analysis-result/References';
import ReportSummary from './analysis-result/ReportSummary';
import ReportTitleBar from './analysis-result/ReportTitleBar';
import ResultBand from './analysis-result/ResultBand';
import type { ReportView } from './analysis-result/types';

// The owner's actions on the report; a pending or failed one only offers deletion, and the public views have none.
export interface ReportActions {
  onShare: () => void;
  onReanalyze: () => void;
  onDelete: () => void;
}

interface ResultProps {
  result: ReportView;
  reportActions?: ReportActions;
  onRetry?: () => void;
  isRetrying?: boolean;
  retryError?: string | null;
  pollError?: string | null;
  onRetryPoll?: () => void;
  isPublic?: boolean;
  // h2 when the report sits inside a page with its own title.
  titleLevel?: 'h1' | 'h2';
  pdfLocked?: boolean;
}

export default function AnalysisResult({
  result,
  reportActions,
  onRetry,
  isRetrying,
  retryError,
  pollError,
  onRetryPoll,
  isPublic = false,
  titleLevel,
  pdfLocked = false,
}: ResultProps) {
  const t = useTranslations('report');
  const format = useFormatter();
  const timeZone = useViewerTimeZone();
  const deleteButton = reportActions && (
    <Button variant="danger" onClick={reportActions.onDelete}>
      <TrashIcon className="size-4" />
      {t('delete')}
    </Button>
  );

  if (result.status === 'pending') {
    return (
      <PendingAnalysis
        createdAt={result.created_at}
        stage={result.stage ?? null}
        sourceType={result.source_type}
        inputText={result.input_text}
        inputUrl={result.input_url}
        fileFilename={result.file_filename}
        connectionError={pollError ?? null}
        onRetry={onRetryPoll}
        actions={deleteButton}
      />
    );
  }

  if (result.status === 'failed') {
    return (
      <div className="mx-auto w-full max-w-2xl">
        {deleteButton && (
          <div className="mb-4 flex justify-end">{deleteButton}</div>
        )}
        <FailedView
          errorCode={result.error_code}
          onRetry={onRetry}
          isRetrying={isRetrying}
          retryError={retryError}
        />
      </div>
    );
  }

  const claims = result.claims ?? [];
  const sources = result.sources ?? [];
  const evidence = numberEvidence(groupSourcesByClaim(claims, sources));
  // One annotation feeds the text and the cards, so both agree on which claims link to each other.
  const { segments, anchored } = annotate(result.input_text ?? '', claims);
  const summary = (result.summary ?? []).map(point => ({
    text: point.text,
    cites: citedReferences(point.sources, sources, evidence.references),
  }));
  // Export opens the browser's print dialog, where the user saves the report as a PDF.
  const handleExport = () => {
    const formattedDate = format.dateTime(new Date(result.created_at), {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      timeZone,
    });
    const originalTitle = document.title;
    document.title = t('documentTitle', { date: formattedDate });
    window.addEventListener(
      'afterprint',
      () => {
        document.title = originalTitle;
      },
      { once: true }
    );
    window.print();
  };

  const exportAction: MenuAction = pdfLocked
    ? {
        label: t('exportPdf'),
        Icon: LockIcon,
        href: UPGRADE_HREF,
        title: t('pdfLocked'),
      }
    : { label: t('exportPdf'), Icon: DownloadIcon, onSelect: handleExport };
  const menuActions: MenuAction[] = reportActions
    ? [
        exportAction,
        {
          label: t('reanalyze'),
          Icon: RefreshIcon,
          onSelect: reportActions.onReanalyze,
        },
        {
          label: t('delete'),
          Icon: TrashIcon,
          onSelect: reportActions.onDelete,
          danger: true,
        },
      ]
    : [exportAction];

  return (
    <div className="flex w-full flex-col gap-8">
      <ReportTitleBar
        title={result.title || t('resultTitle')}
        titleLevel={titleLevel}
        actions={menuActions}
        onShare={reportActions?.onShare}
        bleed={!isPublic}
        completedAt={result.completed_at}
      />

      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 break-words">
        <PrintHeader createdAt={result.created_at} />
        <ResultBand result={result} />
        <ReportSummary lines={summary} />
        <AnalyzedContent
          result={result}
          isPublic={isPublic}
          segments={segments}
        />
        <ClaimsEvidence
          evidence={evidence}
          anchored={anchored}
          searched={result.searched_databases != null}
        />
        <References
          references={evidence.references}
          searchedDatabases={result.searched_databases ?? []}
        />
        {/* Only the owner rates their report, so the public view and the sample do not show it. */}
        {!isPublic && result.analysis_id && (
          <FeedbackCard
            analysisId={result.analysis_id}
            initialFeedback={result.feedback ?? null}
          />
        )}
        {/* Links to /app/* require an account, so they are hidden in the public view. */}
        <Disclaimer showHelp={!isPublic} />
        <PrintFooter />
      </div>
    </div>
  );
}
