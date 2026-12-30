'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';
import Spinner from '@/assets/Spinner';
import Check from '@/assets/Check';
import UploadIcon from '@/assets/Upload';
import Button from '@/components/Button';
import NativeShareButton, {
  canShareNatively,
} from '@/components/NativeShareButton';
import UpgradePrompt from '@/components/UpgradePrompt';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';

interface ShareDialogProps {
  open: boolean;
  reportTitle: string;
  shareUrl: string | null;
  isSharing: boolean;
  error: string | null;
  onCreate: () => void;
  onRemove: () => void;
  onClose: () => void;
  locked?: boolean;
}

export default function ShareDialog({
  open,
  reportTitle,
  shareUrl,
  isSharing,
  error,
  onCreate,
  onRemove,
  onClose,
  locked = false,
}: ShareDialogProps) {
  const t = useTranslations('share');
  const tCommon = useTranslations('common');
  const tCopy = useTranslations('report.copy');
  const titleId = useId();
  const descriptionId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const { state: copyState, copy, reset: resetCopy } = useCopyToClipboard();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSharing) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, isSharing, onClose]);

  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  // Reset `copied` when the link changes (revoke and create again).
  const [trackedUrl, setTrackedUrl] = useState(shareUrl);
  if (trackedUrl !== shareUrl) {
    setTrackedUrl(shareUrl);
    resetCopy();
  }

  if (!open) return null;
  const nativeShare = canShareNatively();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/50 p-4"
      onClick={() => {
        if (!isSharing) onClose();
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
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <UploadIcon className="size-5 text-primary" />
          </span>
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-lg font-black tracking-tight text-ink"
            >
              {t('title')}
            </h2>
            <p
              id={descriptionId}
              className="mt-1 text-sm font-medium text-muted"
            >
              {t('text')}
            </p>
          </div>
        </div>

        {/* Without Pro the existing link answers 404 but can still be turned off, and a new one cannot be created. */}
        {locked ? (
          shareUrl ? (
            <p className="mt-4 rounded-xl bg-warning-soft px-3.5 py-3 text-sm font-semibold text-warning-ink">
              {t('lockedWithLink')}
            </p>
          ) : (
            <UpgradePrompt variant="inline" className="mt-5">
              {t('locked')}
            </UpgradePrompt>
          )
        ) : shareUrl ? (
          <div className="mt-5">
            <label
              htmlFor={`${titleId}-url`}
              className="text-xs font-bold tracking-wide text-muted uppercase"
            >
              {t('link')}
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id={`${titleId}-url`}
                type="text"
                readOnly
                value={shareUrl}
                onFocus={event => event.target.select()}
                className="min-w-0 flex-1 rounded-xl border border-border bg-surface-subtle px-3 py-2.5 text-sm text-body focus:border-primary focus:outline-none"
              />
              <Button
                variant={nativeShare ? 'soft' : 'primary'}
                onClick={() => void copy(shareUrl)}
                className="shrink-0"
              >
                {copyState === 'copied' ? (
                  <>
                    <Check className="size-4" />
                    {tCopy('done')}
                  </>
                ) : (
                  tCopy('button')
                )}
              </Button>
            </div>
            {nativeShare ? (
              <NativeShareButton
                key={shareUrl}
                title={reportTitle}
                url={shareUrl}
              />
            ) : null}
          </div>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="mt-4 text-sm font-semibold text-danger-ink"
          >
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex justify-end gap-3">
          <Button
            ref={closeRef}
            variant="soft"
            onClick={onClose}
            disabled={isSharing}
          >
            {tCommon('close')}
          </Button>
          {shareUrl ? (
            <Button
              variant="danger"
              onClick={onRemove}
              disabled={isSharing}
              aria-busy={isSharing}
            >
              {isSharing ? (
                <Spinner className="size-4 animate-spin text-danger" />
              ) : null}
              {t('remove')}
            </Button>
          ) : (
            !locked && (
              <Button
                onClick={onCreate}
                disabled={isSharing}
                aria-busy={isSharing}
              >
                {isSharing ? (
                  <Spinner className="size-4 animate-spin text-white" />
                ) : null}
                {t('create')}
              </Button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
