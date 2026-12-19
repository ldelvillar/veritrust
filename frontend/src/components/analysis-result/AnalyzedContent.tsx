'use client';

import { useEffect, useId, useState } from 'react';
import { useAuth } from '@clerk/nextjs';
import Chevron from '@/assets/Chevron';
import DocumentIcon from '@/assets/Document';
import DownloadIcon from '@/assets/Download';
import GlobeIcon from '@/assets/Globe';
import Spinner from '@/assets/Spinner';
import WarningIcon from '@/assets/Warning';
import PdfViewer from '@/components/PdfViewer';
import { fetchBlobWithAuth } from '@/lib/apiClient';
import type { Segment } from '@/lib/claimSpans';
import { VERDICT_META, displayHostname, isPdfFilename } from './format';
import JumpLink, { claimCardId, claimTextId } from './JumpLink';
import type { ReportView, Verdict } from './types';

// Legend order, from the most to the least worrying verdict a claim can take.
const LEGEND_ORDER: Verdict[] = ['fake', 'uncertain', 'real'];

const GHOST_BUTTON =
  'inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/5 px-2.5 py-1.5 text-xs font-bold text-primary transition hover:bg-primary/10 focus:ring-2 focus:ring-primary/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60';

function OriginalPdf({ analysisId }: { analysisId: string }) {
  const { getToken } = useAuth();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    fetchBlobWithAuth(getToken, `/analysis/${analysisId}/file`)
      .then(blob => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [analysisId, getToken]);

  if (failed) {
    return (
      <p className="flex items-center gap-2 text-sm font-medium text-faint">
        <WarningIcon className="size-4 shrink-0 text-danger" />
        No se pudo cargar el PDF.
      </p>
    );
  }
  if (!url) {
    return (
      <div className="flex min-h-40 items-center justify-center">
        <Spinner className="size-6 animate-spin text-primary" />
      </div>
    );
  }
  return <PdfViewer file={url} />;
}

function DownloadOriginalFile({
  analysisId,
  filename,
}: {
  analysisId: string;
  filename?: string | null;
}) {
  const { getToken } = useAuth();
  const [downloading, setDownloading] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    setFailed(false);
    try {
      const blob = await fetchBlobWithAuth(
        getToken,
        `/analysis/${analysisId}/file`
      );
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename || 'documento';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      setFailed(true);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={downloading}
      className={GHOST_BUTTON}
    >
      {downloading ? (
        <Spinner className="size-3.5 animate-spin" />
      ) : (
        <DownloadIcon className="size-3.5" />
      )}
      {failed ? 'Reintentar descarga' : 'Descargar original'}
    </button>
  );
}

function ClaimMark({
  text,
  index,
  verdict,
}: {
  text: string;
  index: number;
  verdict: Verdict;
}) {
  const meta = VERDICT_META[verdict];
  // The last word rides with the badge, so a line never starts with a lone number.
  const [, head = '', tail = text] = /^([\s\S]*\s)?(\S+\s*)$/.exec(text) ?? [];
  return (
    <JumpLink
      id={claimTextId(index)}
      to={claimCardId(index)}
      aria-label={`${text} (afirmación ${index + 1}: ${meta.label}. Ir a su evidencia)`}
      className={`rounded-sm box-decoration-clone px-0.5 text-ink underline decoration-2 underline-offset-4 transition-colors focus:ring-2 focus:ring-primary/30 focus:outline-none ${meta.mark}`}
    >
      {head}
      <span className="whitespace-nowrap">
        {tail}
        <sup
          className="ml-1 inline-grid h-4 min-w-4 place-items-center rounded-sm bg-ink-deep px-1 align-super text-2xs leading-none font-bold text-white"
          aria-hidden
        >
          {index + 1}
        </sup>
      </span>
    </JumpLink>
  );
}

export default function AnalyzedContent({
  result,
  isPublic,
  segments,
}: {
  result: ReportView;
  isPublic: boolean;
  // The analysed text split at each marked claim, as `annotate` returns it.
  segments: Segment[];
}) {
  const headingId = useId();
  const pdfPanelId = useId();
  const [pdfOpen, setPdfOpen] = useState(false);
  // The PDF is fetched on the first open and kept afterwards, so closing it does not download it again.
  const [pdfRequested, setPdfRequested] = useState(false);

  if (!result.input_text) return null;

  const url = result.source_type === 'url' ? result.input_url : null;
  const isFile = result.source_type === 'file';
  const filename = isFile ? result.file_filename : null;
  // The binary requires auth, so only the owner's view of a file Analysis offers the original.
  const originalFileId = isFile && !isPublic ? result.analysis_id : undefined;
  const isPdf = isPdfFilename(result.file_filename);
  const SourceIcon = url ? GlobeIcon : DocumentIcon;
  const legend = LEGEND_ORDER.filter(verdict =>
    segments.some(
      segment => segment.claim !== undefined && segment.verdict === verdict
    )
  );

  const togglePdf = () => {
    setPdfRequested(true);
    setPdfOpen(open => !open);
  };

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-2xl border border-line bg-white shadow-sm"
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-6 py-4 md:px-8">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="flex items-center gap-2 text-sm font-bold text-ink"
          >
            <SourceIcon className="size-4 text-primary" aria-hidden />
            Texto analizado
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-sm font-semibold break-all text-primary underline-offset-2 hover:underline focus:ring-2 focus:ring-primary/20 focus:outline-none"
              >
                {displayHostname(url)}
              </a>
            ) : filename ? (
              <span className="font-semibold text-body">{filename}</span>
            ) : (
              'Tal y como se envió a verificar'
            )}
            {(url || filename) && ' · texto extraído'}
          </p>
          {url && (
            <p className="mt-0.5 hidden text-xs break-all text-muted print:block">
              {url}
            </p>
          )}
        </div>
        {originalFileId && (
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {isPdf && (
              <button
                type="button"
                onClick={togglePdf}
                aria-expanded={pdfOpen}
                aria-controls={pdfPanelId}
                className={GHOST_BUTTON}
              >
                {pdfOpen ? 'Ocultar' : 'Ver'} PDF original
                <Chevron
                  className={`size-3.5 transition-transform ${pdfOpen ? 'rotate-180' : ''}`}
                  aria-hidden
                />
              </button>
            )}
            <DownloadOriginalFile
              analysisId={originalFileId}
              filename={result.file_filename}
            />
          </div>
        )}
      </header>

      <div className="px-6 py-5 md:px-8">
        <p className="text-base leading-loose whitespace-pre-wrap text-body">
          {segments.map((segment, position) =>
            segment.claim === undefined ? (
              segment.text
            ) : (
              <ClaimMark
                key={position}
                text={segment.text}
                index={segment.claim}
                verdict={segment.verdict}
              />
            )
          )}
        </p>
        {legend.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3 text-2xs font-semibold text-muted">
            {legend.map(verdict => (
              <span key={verdict} className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2.5 w-4 rounded-sm border-b-2 ${VERDICT_META[verdict].swatch}`}
                  aria-hidden
                />
                {VERDICT_META[verdict].label}
              </span>
            ))}
            <span className="ml-auto text-faint print:hidden">
              Pulsa una afirmación para ver su evidencia
            </span>
          </div>
        )}
      </div>

      {originalFileId && isPdf && (
        <div
          id={pdfPanelId}
          className={`border-t border-line p-4 print:hidden ${pdfOpen ? 'block' : 'hidden'}`}
        >
          {pdfRequested && <OriginalPdf analysisId={originalFileId} />}
        </div>
      )}
    </section>
  );
}
