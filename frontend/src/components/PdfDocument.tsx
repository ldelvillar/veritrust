'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import Spinner from '@/assets/Spinner';
import WarningIcon from '@/assets/Warning';
import Chevron from '@/assets/Chevron';

// The pdf.js worker loads from a CDN at the exact version react-pdf uses, avoiding worker bundling setup in Turbopack.
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export interface PdfDocumentProps {
  file: string | Blob;
  className?: string;
}

const MAX_PAGE_WIDTH = 820;

function CenteredMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-60 items-center justify-center p-6 text-center text-sm font-medium text-muted">
      {children}
    </div>
  );
}

export default function PdfDocument({ file, className }: PdfDocumentProps) {
  const t = useTranslations('report.pdf');
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>();
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    // Remeasures on any size change, a hidden panel opening included, and keeps the last width while it is hidden.
    const observer = new ResizeObserver(() => {
      if (container.clientWidth) setWidth(container.clientWidth);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Reset the state when the document changes (derived state pattern).
  const [prevFile, setPrevFile] = useState(file);
  if (file !== prevFile) {
    setPrevFile(file);
    setPage(1);
    setNumPages(0);
    setFailed(false);
  }

  const pageWidth = width ? Math.min(width - 2, MAX_PAGE_WIDTH) : undefined;

  return (
    <div
      ref={containerRef}
      className={`overflow-hidden rounded-xl border border-line bg-surface-subtle ${className ?? ''}`}
    >
      {failed ? (
        <CenteredMessage>
          <span className="flex flex-col items-center gap-2 text-muted">
            <WarningIcon className="size-6 text-danger" />
            {t('showFailed')}
          </span>
        </CenteredMessage>
      ) : (
        <>
          <div className="flex max-h-160 justify-center overflow-auto p-3">
            <Document
              file={file}
              onLoadSuccess={({ numPages: total }) => setNumPages(total)}
              onLoadError={() => setFailed(true)}
              loading={
                <CenteredMessage>
                  <Spinner className="size-6 animate-spin text-primary" />
                </CenteredMessage>
              }
              error={<CenteredMessage>{t('loadFailed')}</CenteredMessage>}
            >
              <Page
                pageNumber={page}
                width={pageWidth}
                renderAnnotationLayer={false}
                loading={
                  <CenteredMessage>
                    <Spinner className="size-6 animate-spin text-primary" />
                  </CenteredMessage>
                }
                className="shadow-sm"
              />
            </Document>
          </div>

          {numPages > 1 && (
            <div className="flex items-center justify-center gap-4 border-t border-line bg-card px-4 py-2.5">
              <button
                type="button"
                onClick={() => setPage(value => Math.max(1, value - 1))}
                disabled={page <= 1}
                aria-label={t('previous')}
                className="grid size-8 place-items-center rounded-lg border border-line text-muted transition hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Chevron className="size-4 rotate-90" />
              </button>
              <span className="text-sm font-semibold text-body tabular-nums">
                {t('page', { page, total: numPages })}
              </span>
              <button
                type="button"
                onClick={() => setPage(value => Math.min(numPages, value + 1))}
                disabled={page >= numPages}
                aria-label={t('next')}
                className="grid size-8 place-items-center rounded-lg border border-line text-muted transition hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Chevron className="size-4 -rotate-90" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
