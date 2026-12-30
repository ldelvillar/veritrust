'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef } from 'react';
import Spinner from '@/assets/Spinner';
import Warning from '@/assets/Warning';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isConfirming?: boolean;
  confirmDisabled?: boolean;
  errorMessage?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  isConfirming = false,
  confirmDisabled = false,
  errorMessage = null,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const t = useTranslations('common');
  const titleId = useId();
  const descriptionId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isConfirming) onCancel();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, isConfirming, onCancel]);

  useEffect(() => {
    if (open) cancelRef.current?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/50 p-4"
      onClick={() => {
        if (!isConfirming) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClick={event => event.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl"
      >
        <div className="flex items-start gap-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-danger-soft">
            <Warning className="size-5 text-danger-ink" />
          </span>
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-lg font-black tracking-tight text-ink"
            >
              {title}
            </h2>
            <p
              id={descriptionId}
              className="mt-1 text-sm font-medium text-muted"
            >
              {description}
            </p>
          </div>
        </div>

        {errorMessage ? (
          <p
            role="alert"
            className="mt-4 text-sm font-semibold text-danger-ink"
          >
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-6 flex justify-end gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={isConfirming}
            className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-bold text-body transition hover:bg-surface-subtle focus:ring-2 focus:ring-line focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cancelLabel ?? t('cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isConfirming || confirmDisabled}
            aria-busy={isConfirming}
            className="inline-flex items-center gap-2 rounded-xl bg-danger px-4 py-2 text-sm font-bold text-white transition hover:bg-danger-fill-strong focus:ring-2 focus:ring-danger/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isConfirming ? (
              <Spinner className="size-4 animate-spin text-white" />
            ) : null}
            {confirmLabel ?? t('delete')}
          </button>
        </div>
      </div>
    </div>
  );
}
