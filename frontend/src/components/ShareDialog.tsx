'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import Spinner from '@/assets/Spinner';
import Check from '@/assets/Check';
import UploadIcon from '@/assets/Upload';
import Button from '@/components/Button';
import Dialog from '@/components/Dialog';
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
  const urlId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const { state: copyState, copy, reset: resetCopy } = useCopyToClipboard();

  // Reset `copied` when the link changes (revoke and create again).
  const [trackedUrl, setTrackedUrl] = useState(shareUrl);
  if (trackedUrl !== shareUrl) {
    setTrackedUrl(shareUrl);
    resetCopy();
  }

  if (!open) return null;
  const nativeShare = canShareNatively();

  return (
    <Dialog
      Icon={UploadIcon}
      tone="primary"
      title={t('title')}
      description={t('text')}
      busy={isSharing}
      initialFocus={closeRef}
      onClose={onClose}
      error={error}
      actions={
        <>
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
        </>
      }
    >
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
            htmlFor={urlId}
            className="text-xs font-bold tracking-wide text-muted uppercase"
          >
            {t('link')}
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id={urlId}
              type="text"
              readOnly
              value={shareUrl}
              onFocus={event => event.target.select()}
              className="min-w-0 flex-1 rounded-xl border border-border bg-surface-subtle px-3 py-2.5 text-sm text-body focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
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
    </Dialog>
  );
}
