import { useCallback } from 'react';
import { useTranslations } from 'next-intl';

import { ApiError } from '@/lib/apiClient';

/** Turn a failed request into a message in the person's language. */
export function useErrorMessage() {
  const t = useTranslations('apiError');
  const tCommon = useTranslations('common');

  return useCallback(
    (error: unknown): string => {
      if (!(error instanceof ApiError)) return tCommon('connectionError');
      const code = error.code as Parameters<typeof t.has>[0] | null;
      return code && t.has(code) ? t(code) : tCommon('unknownError');
    },
    [t, tCommon]
  );
}
