'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import CrossIcon from '@/assets/Cross';
import WarningIcon from '@/assets/Warning';
import {
  AnalysisEmailsContext,
  useAnalysisEmailsState,
} from '@/hooks/useAnalysisEmails';

/** Holds the choice above the pages, so a failed save is told wherever the user has gone. */
export default function AnalysisEmailsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const t = useTranslations('account.analysisEmails');
  const tCommon = useTranslations('common');
  const state = useAnalysisEmailsState();

  return (
    <AnalysisEmailsContext value={state}>
      {children}
      {state.failed ? (
        <div
          role="alert"
          className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-md items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-sm font-semibold text-danger-ink shadow-lg print:hidden"
        >
          <WarningIcon className="mt-px size-4 shrink-0" aria-hidden />
          <p className="flex-1">{t('saveFailed')}</p>
          <button
            type="button"
            aria-label={tCommon('close')}
            onClick={state.dismissFailure}
            className="-m-1 shrink-0 cursor-pointer rounded-md p-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger-ink"
          >
            <CrossIcon className="size-3.5" aria-hidden />
          </button>
        </div>
      ) : null}
    </AnalysisEmailsContext>
  );
}
