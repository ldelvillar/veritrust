'use client';

import { useTranslations } from 'next-intl';
import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';

import { fetchJsonWithAuth, postFormWithAuth } from '@/lib/apiClient';
import { useApiMutation } from '@/hooks/useApiMutation';
import { refreshHistory } from '@/lib/historyCache';
import type { components, paths } from '@/types/api';

type AnalysisRequest = components['schemas']['AnalysisRequest'];
type CreateAnalysisResponse =
  paths['/analysis']['post']['responses']['200']['content']['application/json'];

export function useAnalysisSubmission() {
  const t = useTranslations('analysis');
  const router = useRouter();
  const { getToken } = useAuth();
  const { mutate, isPending, error, setError } = useApiMutation();

  const startAnalysis = useCallback(
    async (request: () => Promise<CreateAnalysisResponse>) => {
      const data = await mutate(request);
      if (!data) return;
      if (!data.analysis_id) {
        setError(t('noId'));
        return;
      }
      void refreshHistory();
      router.push(`/app/analisis/${data.analysis_id}`);
    },
    [mutate, router, setError, t]
  );

  const submit = useCallback(
    (body: AnalysisRequest) =>
      startAnalysis(() =>
        fetchJsonWithAuth<CreateAnalysisResponse>(getToken, '/analysis', {
          method: 'POST',
          body,
        })
      ),
    [getToken, startAnalysis]
  );

  const submitFile = useCallback(
    (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return startAnalysis(() =>
        postFormWithAuth<CreateAnalysisResponse>(
          getToken,
          '/analysis/file',
          formData
        )
      );
    },
    [getToken, startAnalysis]
  );

  return { submit, submitFile, isLoading: isPending, error, setError };
}
