'use client';

import { useUser } from '@clerk/nextjs';
import { useTranslations } from 'next-intl';
import { createContext, useContext, useState } from 'react';

import { useAccountPreference } from '@/hooks/useAccountPreference';
import { savedTheme, type Theme } from '@/lib/theme';

interface ThemeState {
  theme: Theme;
  // False until the account loads, as there is nowhere to save a choice yet.
  canSave: boolean;
  setTheme: (theme: Theme) => Promise<void>;
  error: string | null;
}

export const ThemeContext = createContext<ThemeState | null>(null);

export function useThemeState(initialTheme: Theme): ThemeState {
  const t = useTranslations('account.theme');
  const { user } = useUser();
  const { chosen, save, failed } = useAccountPreference<Theme>(theme => ({
    theme,
  }));
  const [lastKnown, setLastKnown] = useState(initialTheme);

  // Without a user, before Clerk loads and while signing out, the last theme known stays.
  const account = user ? savedTheme(user.unsafeMetadata) : lastKnown;
  if (account !== lastKnown) setLastKnown(account);
  return {
    theme: chosen ?? account,
    canSave: Boolean(user),
    setTheme: save,
    error: failed ? t('saveFailed') : null,
  };
}

export function useTheme(): ThemeState {
  const state = useContext(ThemeContext);
  if (!state) throw new Error('useTheme necesita un ThemeProvider.');
  return state;
}
