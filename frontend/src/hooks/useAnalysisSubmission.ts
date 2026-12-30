'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';

import { fetchJsonWithAuth, postFormWithAuth } from '@/lib/apiClient';
import { useApiMutation } from '@/hooks/useApiMutation';
import { refreshHistory } from '@/lib/historyCache';
import type { components, paths } from '@/types/api';

type AnalysisRequest = components['schemas']['AnalysisRequest'];
type PreviousAnalysisResponse =
  paths['/analysis/previous']['post']['responses']['200']['content']['application/json'];
type PreviousAnalysis = components['schemas']['PreviousAnalysis'];
type CreateAnalysisResponse =
  paths['/analysis']['post']['responses']['200']['content']['application/json'];

export function useAnalysisSubmission() {
  const t = useTranslations('analysis');
  const router = useRouter();
  const { getToken } = useAuth();
  const { mutate, isPending, error, setError } = useApiMutation();

  const [previous, setPrevious] = useState<{
    analysis: PreviousAnalysis;
    body: AnalysisRequest;
  } | null>(null);

  const startAnalysis = useCallback(
    async (request: () => Promise<CreateAnalysisResponse | null>) => {
      const data = await mutate(request);
      if (!data) return;
      if (!data.analysis_id) {
        setError(t('noId'));
        return;
      }
      // The report takes a moment to open, when a second click on the notice would submit twice.
      setPrevious(null);
      void refreshHistory();
      router.push(`/app/analisis/${data.analysis_id}`);
    },
    [mutate, router, setError, t]
  );

  const create = useCallback(
    (body: AnalysisRequest) =>
      fetchJsonWithAuth<CreateAnalysisResponse>(getToken, '/analysis', {
        method: 'POST',
        body,
      }),
    [getToken]
  );

  // Submit the content of the notice as it was, without looking for its previous Analysis again.
  const submitAgain = useCallback(async () => {
    if (previous) await startAnalysis(() => create(previous.body));
  }, [create, previous, startAnalysis]);

  // Submit the content, or stop and expose its previous Analysis when it already has one.
  const submit = useCallback(
    (body: AnalysisRequest) => {
      setPrevious(null);
      return startAnalysis(async () => {
        // The notice is a courtesy, so a failed lookup never blocks the submission.
        const found = await fetchJsonWithAuth<PreviousAnalysisResponse>(
          getToken,
          '/analysis/previous',
          { method: 'POST', body }
        ).catch(() => null);
        if (found?.previous) {
          setPrevious({ analysis: found.previous, body });
          return null;
        }
        return create(body);
      });
    },
    [create, getToken, startAnalysis]
  );

  const clearPrevious = useCallback(() => setPrevious(null), []);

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

  return {
    submit,
    submitAgain,
    submitFile,
    previous: previous?.analysis ?? null,
    clearPrevious,
    isLoading: isPending,
    error,
    setError,
  };
}
