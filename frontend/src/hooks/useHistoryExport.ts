'use client';

import { useCallback, useState } from 'react';
import { useAuth } from '@clerk/nextjs';
import { useTranslations } from 'next-intl';

import { fetchBlobWithAuth, ApiError } from '@/lib/apiClient';
import { useErrorMessage } from '@/hooks/useErrorMessage';
import { refreshPlanOnPlanError } from '@/lib/planCache';

const EXPORT_FILENAME = 'historial-veritrust.csv';

export function useHistoryExport(path: string) {
  const t = useTranslations('history');
  const errorMessage = useErrorMessage();
  const { getToken } = useAuth();
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runExport = useCallback(async () => {
    setError(null);
    setIsExporting(true);
    try {
      const blob = await fetchBlobWithAuth(getToken, path);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = EXPORT_FILENAME;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      refreshPlanOnPlanError(err);
      setError(err instanceof ApiError ? errorMessage(err) : t('exportFailed'));
    } finally {
      setIsExporting(false);
    }
  }, [getToken, path, errorMessage, t]);

  return { runExport, isExporting, error };
}
