'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState, type ReactNode } from 'react';
import Spinner from '@/assets/Spinner';
import TrashIcon from '@/assets/Trash';
import WarningIcon from '@/assets/Warning';
import Dialog from '@/components/Dialog';
import { usePlanFormat } from '@/hooks/usePlanFormat';

interface DeleteAllDialogProps {
  open: boolean;
  // null if the Plan hides part of the History and the total is unknown.
  count: number | null;
  isConfirming?: boolean;
  errorMessage?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

const strong = (chunks: ReactNode) => (
  <strong className="text-body">{chunks}</strong>
);

export default function DeleteAllDialog(props: DeleteAllDialogProps) {
  if (!props.open) return null;
  return <DeleteAllDialogInner {...props} />;
}

function DeleteAllDialogInner({
  count,
  isConfirming = false,
  errorMessage = null,
  onConfirm,
  onCancel,
}: DeleteAllDialogProps) {
  const t = useTranslations('account.deleteAll');
  const tCommon = useTranslations('common');
  const { formatCount } = usePlanFormat();
  const phrase = t('phrase');
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState('');

  const matches = value.trim() === phrase;

  return (
    <Dialog
      Icon={WarningIcon}
      tone="danger"
      title={t('title')}
      description={
        count === null
          ? t.rich('textAll', { b: strong })
          : t.rich('text', { count, number: formatCount(count), b: strong })
      }
      busy={isConfirming}
      initialFocus={inputRef}
      onClose={onCancel}
      error={errorMessage}
      actions={
        <>
          <button
            type="button"
            onClick={onCancel}
            disabled={isConfirming}
            className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-bold text-body transition hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {tCommon('cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isConfirming || !matches}
            aria-busy={isConfirming}
            className="inline-flex items-center gap-2 rounded-xl bg-danger px-4 py-2 text-sm font-bold text-white transition hover:bg-danger-fill-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isConfirming ? (
              <Spinner className="size-4 animate-spin text-white" />
            ) : (
              <TrashIcon className="size-4" aria-hidden />
            )}
            {isConfirming ? t('confirming') : t('confirm')}
          </button>
        </>
      }
    >
      <label className="mt-5 block">
        <span className="mb-2 block text-sm font-bold text-body">
          {t.rich('type', {
            phrase,
            b: chunks => (
              <span className="font-extrabold tracking-wide text-danger-ink">
                {chunks}
              </span>
            ),
          })}
        </span>
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={event => setValue(event.target.value)}
          disabled={isConfirming}
          autoComplete="off"
          spellCheck={false}
          aria-label={t('typeLabel', { phrase })}
          placeholder={phrase}
          className="w-full rounded-xl border border-line-strong bg-surface-subtle px-3.5 py-2.5 text-sm font-semibold tracking-wide text-ink transition outline-none placeholder:font-semibold placeholder:tracking-wide placeholder:text-faint focus:border-danger focus:bg-card focus:ring-1 focus:ring-danger disabled:opacity-50"
        />
      </label>
    </Dialog>
  );
}
