'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import WarningIcon from '@/assets/Warning';
import Button from '@/components/Button';

export default function CuentaError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('account');
  const tCommon = useTranslations('common');

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-line bg-card p-8 text-center shadow-sm">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger-ink">
          <WarningIcon className="size-6" aria-hidden />
        </span>
        <h1 className="mt-5 text-xl font-black tracking-tight text-ink">
          {t('errorTitle')}
        </h1>
        <p className="mt-2 text-sm font-medium text-muted">{t('errorText')}</p>
        <Button onClick={reset} className="mt-6">
          {tCommon('retry')}
        </Button>
      </div>
    </section>
  );
}
