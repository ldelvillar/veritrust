'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslations } from 'next-intl';
import { useAuth } from '@clerk/nextjs';
import Chevron from '@/assets/Chevron';
import DocumentIcon from '@/assets/Document';
import DownloadIcon from '@/assets/Download';
import GlobeIcon from '@/assets/Globe';
import Spinner from '@/assets/Spinner';
import WarningIcon from '@/assets/Warning';
import PdfViewer from '@/components/PdfViewer';
import { fetchBlobWithAuth } from '@/lib/apiClient';
import { EXPAND_TEXT_EVENT } from '@/lib/jumpTo';
import type { Segment } from '@/lib/claimSpans';
import { VERDICT_META, displayHostname, isPdfFilename } from './format';
import JumpLink, { claimCardId, claimTextId } from './JumpLink';
import type { ReportView, Verdict } from './types';

// Legend order, from the most to the least worrying verdict a claim can take.
const LEGEND_ORDER: Verdict[] = ['fake', 'uncertain', 'real'];

// Height the text is clipped to when it runs past about eight lines.
const CLAMP_PX = 236;
// Overflow under this much is not worth a toggle, so a text barely past the clip stays whole.
const CLAMP_SLACK_PX = 36;

const GHOST_BUTTON =
  'inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/5 px-2.5 py-1.5 text-xs font-bold text-primary transition hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60';

function OriginalPdf({ analysisId }: { analysisId: string }) {
  const t = useTranslations('report');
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
        {t('pdf.loadFailed')}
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
  const t = useTranslations('report.text');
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
      anchor.download = filename || t('filename');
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
      {failed ? t('retryDownload') : t('download')}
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
  const t = useTranslations('report.text');
  const tVerdict = useTranslations('verdict');
  const meta = VERDICT_META[verdict];
  // The last word rides with the badge, so a line never starts with a lone number.
  const [, head = '', tail = text] = /^([\s\S]*\s)?(\S+\s*)$/.exec(text) ?? [];
  return (
    <JumpLink
      id={claimTextId(index)}
      to={claimCardId(index)}
      className={`rounded-sm box-decoration-clone px-0.5 text-ink underline decoration-2 underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${meta.mark}`}
    >
      {head}
      <span className="relative whitespace-nowrap">
        {tail}
        <sup
          className="ml-1 inline-grid h-4 min-w-4 place-items-center rounded-sm bg-ink-deep px-1 align-super text-xs leading-none font-bold text-white"
          aria-hidden
        >
          {index + 1}
        </sup>
        <span className="sr-only select-none">
          {` ${t('markLabel', { number: index + 1, verdict: tVerdict(verdict) })}`}
        </span>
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
  const t = useTranslations('report.text');
  const tVerdict = useTranslations('verdict');
  const headingId = useId();
  const pdfPanelId = useId();
  const [pdfOpen, setPdfOpen] = useState(false);
  // The PDF is fetched on the first open and kept afterwards, so closing it does not download it again.
  const [pdfRequested, setPdfRequested] = useState(false);
  const textId = useId();
  const textRef = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const hasText = Boolean(result.input_text);

  useEffect(() => {
    const element = textRef.current;
    if (!element) return;
    const measure = () =>
      setOverflows(element.scrollHeight > CLAMP_PX + CLAMP_SLACK_PX);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    // Opens synchronously, so the mark being jumped to or the page being printed is laid out in full first.
    const open = () => flushSync(() => setExpanded(true));
    window.addEventListener(EXPAND_TEXT_EVENT, open);
    window.addEventListener('beforeprint', open);
    return () => {
      observer.disconnect();
      window.removeEventListener(EXPAND_TEXT_EVENT, open);
      window.removeEventListener('beforeprint', open);
    };
  }, [hasText]);

  if (!result.input_text) return null;

  const url = result.source_type === 'url' ? result.input_url : null;
  const isFile = result.source_type === 'file';
  const filename = isFile ? result.file_filename : null;
  // The binary requires auth, so only the owner's view of a file Analysis offers the original.
  const originalFileId = isFile && !isPublic ? result.analysis_id : undefined;
  const isPdf = isPdfFilename(result.file_filename);
  const SourceIcon = url ? GlobeIcon : DocumentIcon;
  const clamped = overflows && !expanded;
  const located = new Set(
    segments.flatMap(segment =>
      segment.claim === undefined ? [] : [segment.claim]
    )
  ).size;
  const claimCount = result.claims?.length ?? 0;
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
      className="rounded-2xl border border-line bg-card shadow-sm print:break-inside-avoid print:[box-decoration-break:clone] print:shadow-none"
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-6 py-4 md:px-8 print:break-inside-avoid print:break-after-avoid">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="flex items-center gap-2 text-sm font-bold text-ink"
          >
            <SourceIcon className="size-4 text-primary" aria-hidden />
            {t('title')}
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-sm font-semibold break-all text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {displayHostname(url)}
              </a>
            ) : filename ? (
              <span className="font-semibold text-body">{filename}</span>
            ) : (
              t('asSent')
            )}
            {(url || filename) && ` · ${t('extracted')}`}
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
                {pdfOpen ? t('hidePdf') : t('showPdf')}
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
        <div
          data-clamped={clamped}
          className={`relative ${clamped ? 'max-h-59 overflow-hidden print:max-h-none print:overflow-visible' : ''}`}
        >
          <p
            id={textId}
            ref={textRef}
            className="max-w-[72ch] text-base leading-loose whitespace-pre-wrap text-body"
          >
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
          {clamped && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-card to-transparent print:hidden"
            />
          )}
        </div>
        {overflows && (
          <button
            type="button"
            onClick={() => setExpanded(open => !open)}
            aria-expanded={expanded}
            aria-controls={textId}
            className={`mt-3 ${GHOST_BUTTON} print:hidden`}
          >
            {expanded ? t('less') : t('more', { count: located })}
            <Chevron
              className={`size-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`}
              aria-hidden
            />
          </button>
        )}
        {legend.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3 text-xs font-semibold text-muted">
            {legend.map(verdict => (
              <span key={verdict} className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2.5 w-4 rounded-sm border-b-2 ${VERDICT_META[verdict].swatch}`}
                  aria-hidden
                />
                {tVerdict(verdict)}
              </span>
            ))}
            <span className="ml-auto text-faint print:hidden">
              {t('legendHint')}
            </span>
          </div>
        )}
        {located < claimCount && (
          <p className="mt-3 text-xs text-muted">
            {t('located', {
              located,
              total: claimCount,
              missing: claimCount - located,
            })}
          </p>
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
