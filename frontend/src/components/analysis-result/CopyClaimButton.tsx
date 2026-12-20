'use client';

import CheckIcon from '@/assets/Check';
import ClipboardIcon from '@/assets/Clipboard';
import { COPY_LABEL, useCopyToClipboard } from '@/hooks/useCopyToClipboard';

const STATE_CLASS = {
  idle: 'border-line-strong bg-white text-primary hover:border-primary',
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
  const { state, copy } = useCopyToClipboard();
  const Icon = state === 'copied' ? CheckIcon : ClipboardIcon;

  return (
    <span className="inline-flex print:hidden">
      <button
        type="button"
        onClick={() => copy(getText())}
        aria-label={`${COPY_LABEL[state]} afirmación ${claimNumber}`}
        title="Copiar veredicto, explicación y fuentes"
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition focus:ring-2 focus:ring-primary/30 focus:outline-none ${STATE_CLASS[state]}`}
      >
        <Icon className="size-3.5 shrink-0" aria-hidden />
        {COPY_LABEL[state]}
      </button>
      <span role="status" className="sr-only">
        {state === 'idle' ? '' : COPY_LABEL[state]}
      </span>
    </span>
  );
}
