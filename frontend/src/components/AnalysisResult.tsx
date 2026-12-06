'use client';

import DownloadIcon from '@/assets/Download';
import LinkIcon from '@/assets/Link';
import LockIcon from '@/assets/Lock';
import RefreshIcon from '@/assets/Refresh';
import TrashIcon from '@/assets/Trash';
import { UPGRADE_HREF } from '@/lib/plan';
import {
  citedReferences,
  groupSourcesByClaim,
  numberEvidence,
} from '@/lib/evidence';
import Button from './Button';
import PageHeader from './PageHeader';
import PendingAnalysis from './PendingAnalysis';
import { ProLockedButton } from './UpgradePrompt';
import ActionsMenu, { type MenuAction } from './analysis-result/ActionsMenu';
import AnalyzedContent from './analysis-result/AnalyzedContent';
import ClaimsEvidence from './analysis-result/ClaimsEvidence';
import Disclaimer from './analysis-result/Disclaimer';
import FailedView from './analysis-result/FailedView';
import FeedbackCard from './analysis-result/FeedbackCard';
import PrintFooter from './analysis-result/PrintFooter';
import PrintHeader from './analysis-result/PrintHeader';
import References from './analysis-result/References';
import ReportSummary from './analysis-result/ReportSummary';
import ResultBand from './analysis-result/ResultBand';
import { formatDuration, pluralize } from './analysis-result/format';
import type { ReportView } from './analysis-result/types';

const PDF_LOCKED_TITLE =
  'Exportar el informe en PDF es una función del plan Pro';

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
  pdfLocked = false,
}: ResultProps) {
  const deleteButton = reportActions && (
    <Button variant="danger" onClick={reportActions.onDelete}>
      <TrashIcon className="size-4" />
      Eliminar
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
  const summary = (result.summary ?? []).map(point => ({
    text: point.text,
    cites: citedReferences(point.sources, sources, evidence.references),
  }));
  const analyzedAt = new Date(
    result.completed_at ?? result.created_at
  ).toLocaleString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const duration = formatDuration(result.created_at, result.completed_at);
  const runFacts = [
    `Analizado el ${analyzedAt}`,
    pluralize(claims.length, 'afirmación', 'afirmaciones'),
    pluralize(sources.length, 'fuente', 'fuentes'),
    duration && `duró ${duration}`,
    result.origin === 'mcp' && 'desde un asistente de IA (MCP)',
  ]
    .filter(Boolean)
    .join(' · ');

  // Export opens the browser's print dialog, where the user saves the report as a PDF.
  const handleExport = () => {
    const formattedDate = new Date(result.created_at).toLocaleDateString(
      'es-ES'
    );
    const originalTitle = document.title;
    document.title = `Informe VeriTrust - ${formattedDate}`;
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
        label: 'Exportar PDF',
        Icon: LockIcon,
        href: UPGRADE_HREF,
        title: PDF_LOCKED_TITLE,
      }
    : { label: 'Exportar PDF', Icon: DownloadIcon, onSelect: handleExport };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PrintHeader createdAt={result.created_at} />

      <PageHeader
        title={result.title || 'Resultado del análisis'}
        subtitle={runFacts}
        actionsClassName="print:hidden"
        actions={
          reportActions ? (
            <>
              <Button variant="soft" onClick={reportActions.onShare}>
                <LinkIcon className="size-4" />
                Compartir
              </Button>
              <ActionsMenu
                actions={[
                  exportAction,
                  {
                    label: 'Volver a analizar',
                    Icon: RefreshIcon,
                    onSelect: reportActions.onReanalyze,
                  },
                  {
                    label: 'Eliminar',
                    Icon: TrashIcon,
                    onSelect: reportActions.onDelete,
                    danger: true,
                  },
                ]}
              />
            </>
          ) : pdfLocked ? (
            <ProLockedButton title={PDF_LOCKED_TITLE}>
              Exportar PDF
            </ProLockedButton>
          ) : (
            <Button variant="soft" onClick={handleExport}>
              <DownloadIcon className="size-4" />
              Exportar PDF
            </Button>
          )
        }
      />

      <ResultBand result={result} />

      <div className="flex min-w-0 flex-col gap-6">
        <ReportSummary lines={summary} />
        <AnalyzedContent result={result} isPublic={isPublic} />
        <ClaimsEvidence evidence={evidence} />
        <References references={evidence.references} />
        {/* Only the owner rates their report, so the public view and the sample do not show it. */}
        {!isPublic && result.analysis_id && (
          <FeedbackCard
            analysisId={result.analysis_id}
            initialFeedback={result.feedback ?? null}
          />
        )}
        <Disclaimer />
      </div>

      {/* Links to /app/* require an account, so they are hidden in the public view. */}
      {!isPublic && (
        <div className="flex flex-wrap gap-3 print:hidden">
          <Button href="/app/analisis" variant="soft">
            Analizar otro contenido
          </Button>
          <Button href="/app/ayuda" variant="soft">
            Cómo leer este informe
          </Button>
        </div>
      )}

      <PrintFooter />
    </div>
  );
}
