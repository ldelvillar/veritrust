'use client';

import { useUser } from '@clerk/nextjs';
import { useLocale } from 'next-intl';
import { createContext, useContext, useEffect } from 'react';

import { useAccountPreference } from '@/hooks/useAccountPreference';
import { isLocaleCookie } from '@/i18n/localeCookie';
import { isLocale } from '@/i18n/locales';
import { queueAccountSave } from '@/lib/accountSaves';

interface AnalysisEmailsState {
  enabled: boolean;
  // False until the account loads, as there is nowhere to save a choice yet.
  canSave: boolean;
  setEnabled: (enabled: boolean) => Promise<void>;
  failed: boolean;
  dismissFailure: () => void;
}

export const AnalysisEmailsContext = createContext<AnalysisEmailsState | null>(
  null
);

export function useAnalysisEmailsState(): AnalysisEmailsState {
  const locale = useLocale();
  const { user } = useUser();
  const { chosen, save, failed, dismissFailure } =
    useAccountPreference<boolean>(analysisEmails => ({
      analysisEmails,
      emailLanguage: locale,
    }));
  const metadata = user?.unsafeMetadata;
  const saved = metadata?.analysisEmails === true;

  // Without a language in the account the app follows the one picked in this browser, so the emails must too.
  const isOutdated =
    saved &&
    !isLocale(metadata?.language) &&
    metadata?.emailLanguage !== locale;
  useEffect(() => {
    if (!user || !isOutdated || !isLocaleCookie(locale)) return;
    // If it fails, the next visit tries again.
    queueAccountSave(() =>
      user.updateMetadata({ unsafeMetadata: { emailLanguage: locale } })
    ).catch(() => {});
  }, [user, isOutdated, locale]);

  return {
    enabled: chosen ?? saved,
    canSave: Boolean(user),
    setEnabled: save,
    failed,
    dismissFailure,
  };
}

export function useAnalysisEmails(): AnalysisEmailsState {
  const state = useContext(AnalysisEmailsContext);
  if (!state)
    throw new Error('useAnalysisEmails necesita un AnalysisEmailsProvider.');
  return state;
}
