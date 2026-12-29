'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import ArrowRightIcon from '@/assets/ArrowRight';
import RefreshIcon from '@/assets/Refresh';
import Warning from '@/assets/Warning';
import Button from '@/components/Button';
import PageHeader from '@/components/PageHeader';

import HistoryStatePanel from './_components/HistoryStatePanel';

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function HistorialError({ error, reset }: ErrorProps) {
  const t = useTranslations('history');
  const tCommon = useTranslations('common');

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-8 md:px-6 lg:py-10">
      <div className="mb-6">
        <PageHeader
          eyebrow={t('eyebrow')}
          title={t('title')}
          subtitle={t('subtitle')}
        />
      </div>

      <HistoryStatePanel
        variant="red"
        icon={<Warning className="size-9.5" />}
        eyebrow={t('errorEyebrow')}
        title={t('errorTitle')}
        lead={t.rich('errorLead', {
          b: chunks => <b className="font-bold text-body">{chunks}</b>,
        })}
        actions={
          <>
            <Button onClick={reset} size="lg">
              <RefreshIcon className="size-4.5" aria-hidden />
              {tCommon('retry')}
            </Button>
            <Button href="/app/analisis" variant="soft" size="lg">
              <ArrowRightIcon className="size-4.5" aria-hidden />
              {t('goToNew')}
            </Button>
          </>
        }
        footer={
          <div className="relative mt-8 inline-flex max-w-full items-center gap-2.5 rounded-lg border border-line bg-surface-subtle px-3.5 py-2.5 font-mono text-xs text-faint">
            <span
              className="size-1.75 shrink-0 rounded-full bg-danger"
              aria-hidden
            />
            <span className="truncate">{t('errorService')}</span>
          </div>
        }
      />
    </section>
  );
}
