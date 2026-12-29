import { useCallback, useEffect, useRef, useState } from 'react';

export type CopyState = 'idle' | 'copied' | 'error';

/** The `copy` message for each state. */
export const COPY_TEXT = {
  idle: 'button',
  copied: 'done',
  error: 'failed',
} as const satisfies Record<CopyState, string>;

const RESET_MS = 2000;

export function useCopyToClipboard() {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const reset = useCallback(() => {
    clearTimeout(timer.current);
    setState('idle');
  }, []);

  const copy = useCallback(async (text: string) => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('error');
    }
    timer.current = setTimeout(() => setState('idle'), RESET_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return { state, copy, reset };
}
