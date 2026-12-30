'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import UploadIcon from '@/assets/Upload';
import Button from '@/components/Button';

// Errors of a menu the user closed or that is already open.
const HARMLESS_ERRORS = ['AbortError', 'InvalidStateError'];

/** Whether this browser can open the device's own share menu. */
export const canShareNatively = () =>
  typeof navigator !== 'undefined' && typeof navigator.share === 'function';

// Opens the device's own share menu with a link.
export default function NativeShareButton({
  title,
  url,
}: {
  title: string;
  url: string;
}) {
  const t = useTranslations('share');
  const tReport = useTranslations('report');
  const [failed, setFailed] = useState(false);

  const handleShare = async () => {
    setFailed(false);
    try {
      await navigator.share({ title, url });
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (!HARMLESS_ERRORS.includes(name)) setFailed(true);
    }
  };

  return (
    <>
      <Button onClick={() => void handleShare()} className="mt-3 w-full">
        <UploadIcon aria-hidden />
        {tReport('share')}
      </Button>
      {failed ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-danger-ink">
          {t('menuFailed')}
        </p>
      ) : null}
    </>
  );
}
