'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import Spinner from '@/assets/Spinner';
import Warning from '@/assets/Warning';
import Dialog from '@/components/Dialog';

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
  const cancelRef = useRef<HTMLButtonElement>(null);

  if (!open) return null;

  return (
    <Dialog
      Icon={Warning}
      tone="danger"
      title={title}
      description={description}
      busy={isConfirming}
      initialFocus={cancelRef}
      onClose={onCancel}
      error={errorMessage}
      actions={
        <>
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={isConfirming}
            className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-bold text-body transition hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cancelLabel ?? t('cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isConfirming || confirmDisabled}
            aria-busy={isConfirming}
            className="inline-flex items-center gap-2 rounded-xl bg-danger px-4 py-2 text-sm font-bold text-white transition hover:bg-danger-fill-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isConfirming ? (
              <Spinner className="size-4 animate-spin text-white" />
            ) : null}
            {confirmLabel ?? t('delete')}
          </button>
        </>
      }
    />
  );
}
