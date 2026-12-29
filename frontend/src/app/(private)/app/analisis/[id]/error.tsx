'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import WarningIcon from '@/assets/Warning';
import Button from '@/components/Button';

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AnalisisError({ error, reset }: ErrorProps) {
  const t = useTranslations('analysis');
  const tCommon = useTranslations('common');
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-12">
      <div className="flex w-full max-w-2xl flex-col items-center gap-5 rounded-2xl border border-danger/20 bg-card p-8 text-center shadow-2xl shadow-danger-soft/50 md:p-12">
        <div className="flex size-16 items-center justify-center rounded-full bg-danger-soft text-danger-ink">
          <WarningIcon className="size-8" />
        </div>
        <div>
          <h2 className="mb-2 text-2xl font-bold text-ink">
            {t('errorTitle')}
          </h2>
          <p className="text-base text-body">{t('errorText')}</p>
        </div>
        <div className="mt-3 flex gap-3">
          <Button onClick={reset} size="lg">
            {tCommon('retry')}
          </Button>
          <Button
            variant="soft"
            size="lg"
            onClick={() => router.replace('/app/historial')}
          >
            {t('backToHistory')}
          </Button>
        </div>
      </div>
    </div>
  );
}
