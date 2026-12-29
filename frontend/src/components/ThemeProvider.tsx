'use client';

import type { ReactNode } from 'react';

import { ThemeContext, useThemeState } from '@/hooks/useTheme';
import type { Theme } from '@/lib/theme';

// The stylesheet reads data-theme from the page root, so the theme ends where the app does.
export default function ThemeProvider({
  initialTheme,
  children,
}: {
  initialTheme: Theme;
  children: ReactNode;
}) {
  const state = useThemeState(initialTheme);

  return (
    <ThemeContext value={state}>
      <div data-theme={state.theme} className="contents">
        {children}
      </div>
    </ThemeContext>
  );
}
