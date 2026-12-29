'use client';

import { useUser } from '@clerk/nextjs';
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react';

import { savedTheme, type Theme } from '@/lib/theme';

const SAVE_ERROR =
  'No se pudo guardar el tema en tu cuenta. Inténtalo de nuevo.';

interface ThemeState {
  theme: Theme;
  // False until the account loads, as there is nowhere to save a choice yet.
  canSave: boolean;
  setTheme: (theme: Theme) => Promise<void>;
  error: string | null;
}

export const ThemeContext = createContext<ThemeState | null>(null);

export function useThemeState(initialTheme: Theme): ThemeState {
  const { user } = useUser();
  // Shown at once, until the account holds it or its save fails.
  const [chosen, setChosen] = useState<Theme | null>(null);
  const [lastKnown, setLastKnown] = useState(initialTheme);
  const [error, setError] = useState<string | null>(null);
  const lastChoice = useRef(0);
  const saves = useRef(Promise.resolve());

  const setTheme = useCallback(
    (theme: Theme) => {
      if (!user) return Promise.resolve();
      setError(null);
      setChosen(theme);
      const choice = ++lastChoice.current;
      // One save at a time, so the account ends with the last choice.
      saves.current = saves.current.then(async () => {
        if (lastChoice.current !== choice) return;
        try {
          await user.updateMetadata({ unsafeMetadata: { theme } });
        } catch {
          if (lastChoice.current === choice) setError(SAVE_ERROR);
        }
        if (lastChoice.current === choice) setChosen(null);
      });
      return saves.current;
    },
    [user]
  );

  // Without a user, before Clerk loads and while signing out, the last theme known stays.
  const account = user
    ? (savedTheme(user.unsafeMetadata) ?? 'system')
    : lastKnown;
  if (account !== lastKnown) setLastKnown(account);
  return {
    theme: chosen ?? account,
    canSave: Boolean(user),
    setTheme,
    error,
  };
}

export function useTheme(): ThemeState {
  const state = useContext(ThemeContext);
  if (!state) throw new Error('useTheme necesita un ThemeProvider.');
  return state;
}
