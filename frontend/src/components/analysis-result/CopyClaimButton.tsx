'use client';

import { useTranslations } from 'next-intl';
import CheckIcon from '@/assets/Check';
import ClipboardIcon from '@/assets/Clipboard';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';

const STATE_TEXT = {
  idle: 'button',
  copied: 'done',
  error: 'failed',
} as const;

const STATE_CLASS = {
  idle: 'border-line-strong bg-card text-primary hover:border-primary',
  copied: 'border-success-soft bg-success-soft text-success-ink',
  error: 'border-danger/30 bg-danger-soft text-danger-ink',
};

// Copies one claim as plain text, and says whether it worked; it never prints.
export default function CopyClaimButton({
  getText,
  claimNumber,
}: {
  // Built on click, so cards do not build text nobody copies.
  getText: () => string;
  claimNumber: number;
}) {
  const t = useTranslations('report.copy');
  const { state, copy } = useCopyToClipboard();
  const label = t(STATE_TEXT[state]);
  const Icon = state === 'copied' ? CheckIcon : ClipboardIcon;

  return (
    <span className="inline-flex print:hidden">
      <button
        type="button"
        onClick={() => copy(getText())}
        aria-label={t('buttonLabel', { state: label, number: claimNumber })}
        title={t('buttonTitle')}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition focus:ring-2 focus:ring-primary/30 focus:outline-none ${STATE_CLASS[state]}`}
      >
        <Icon className="size-3.5 shrink-0" aria-hidden />
        {label}
      </button>
      <span role="status" className="sr-only">
        {state === 'idle' ? '' : label}
      </span>
    </span>
  );
}
