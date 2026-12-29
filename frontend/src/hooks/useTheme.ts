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
  // Shown at once, and kept until its save fails.
  const [chosen, setChosen] = useState<Theme | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lastChosen = useRef<Theme | null>(null);
  const saves = useRef(Promise.resolve());

  const setTheme = useCallback(
    (theme: Theme) => {
      if (!user) return Promise.resolve();
      setError(null);
      setChosen(theme);
      lastChosen.current = theme;
      // One save at a time, so the account ends with the last choice.
      saves.current = saves.current.then(async () => {
        if (lastChosen.current !== theme) return;
        try {
          await user.updateMetadata({ unsafeMetadata: { theme } });
        } catch {
          if (lastChosen.current !== theme) return;
          setChosen(null);
          setError(SAVE_ERROR);
        }
      });
      return saves.current;
    },
    [user]
  );

  const account = user ? (savedTheme(user.unsafeMetadata) ?? 'system') : null;
  return {
    theme: chosen ?? account ?? initialTheme,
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
