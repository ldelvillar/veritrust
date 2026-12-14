'use client';

import { useCallback } from 'react';
import { useAuth } from '@clerk/nextjs';

import { fetchJsonWithAuth } from '@/lib/apiClient';
import { useApiMutation } from '@/hooks/useApiMutation';
import { refreshHistoryLists } from '@/lib/historyCache';
import type { paths } from '@/types/api';

type ShareResponse =
  paths['/analysis/{analysis_id}/share']['post']['responses']['200']['content']['application/json'];
type UnshareResponse =
  paths['/analysis/{analysis_id}/share']['delete']['responses']['200']['content']['application/json'];

export function useAnalysisShare() {
  const { getToken } = useAuth();
  const { mutate, isPending, error, setError } = useApiMutation();

  const createShare = useCallback(
    async (analysisId: string): Promise<string | null> => {
      // The lists carry each row's link too, so they refresh with the report.
      const data = await mutate(async () => {
        const shared = await fetchJsonWithAuth<ShareResponse>(
          getToken,
          `/analysis/${analysisId}/share`,
          { method: 'POST' }
        );
        await refreshHistoryLists();
        return shared;
      });
      return data?.share_token ?? null;
    },
    [getToken, mutate]
  );

  const removeShare = useCallback(
    async (analysisId: string): Promise<boolean> => {
      const data = await mutate(async () => {
        const unshared = await fetchJsonWithAuth<UnshareResponse>(
          getToken,
          `/analysis/${analysisId}/share`,
          { method: 'DELETE' }
        );
        await refreshHistoryLists();
        return unshared;
      });
      return data !== null;
    },
    [getToken, mutate]
  );

  return { createShare, removeShare, isSharing: isPending, error, setError };
}
