'use client';

import { useCallback } from 'react';
import { useAuth } from '@clerk/nextjs';

import { fetchJsonWithAuth } from '@/lib/apiClient';
import { useApiMutation } from '@/hooks/useApiMutation';
import { refreshHistoryLists } from '@/lib/historyCache';
import type { paths } from '@/types/api';

type PinResponse =
  paths['/analysis/{analysis_id}/pin']['put']['responses']['200']['content']['application/json'];

export function useAnalysisPin() {
  const { getToken } = useAuth();
  const { mutate, isPending, error, setError } = useApiMutation();

  const setPinned = useCallback(
    async (analysisId: string, pinned: boolean): Promise<boolean> => {
      const data = await mutate(async () => {
        const result = await fetchJsonWithAuth<PinResponse>(
          getToken,
          `/analysis/${analysisId}/pin`,
          { method: pinned ? 'PUT' : 'DELETE' }
        );
        await refreshHistoryLists();
        return result;
      });
      return data !== null;
    },
    [getToken, mutate]
  );

  return { setPinned, isPinning: isPending, error, setError };
}
