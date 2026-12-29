'use client';

import { useCallback, useState } from 'react';
import { useAuth } from '@clerk/nextjs';

import PageHeader from '@/components/PageHeader';
import { ApiError, fetchBlobWithAuth } from '@/lib/apiClient';
import { useAllAnalysesDeletion } from '@/hooks/useAllAnalysesDeletion';
import { usePlan } from '@/hooks/usePlan';

import AccountSummaryCard from './_components/AccountSummaryCard';
import ExportDataCard from './_components/ExportDataCard';
import DangerZoneCard from './_components/DangerZoneCard';
import DeleteAllDialog from './_components/DeleteAllDialog';
import McpCard from './_components/McpCard';
import PlanCard from './_components/PlanCard';
import ThemeCard from './_components/ThemeCard';

interface CuentaClientProps {
  initialCount: number;
}

// Full export for any Plan (GDPR art. 20), including the analyses the History hides.
const EXPORT_ALL_PATH = '/account/export';

const EXPORT_FALLBACK_ERROR =
  'No se pudieron exportar tus datos. Inténtalo de nuevo.';

export default function CuentaClient({ initialCount }: CuentaClientProps) {
  const { getToken } = useAuth();

  const [count, setCount] = useState(initialCount);
  const { limits } = usePlan();
  const historyDays = limits?.history_days ?? null;

  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExport = useCallback(async () => {
    setExportError(null);
    setIsExporting(true);
    try {
      const blob = await fetchBlobWithAuth(getToken, EXPORT_ALL_PATH);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'veritrust-mis-datos.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(
        err instanceof ApiError ? err.message : EXPORT_FALLBACK_ERROR
      );
    } finally {
      setIsExporting(false);
    }
  }, [getToken]);

  const {
    removeAll,
    isDeleting,
    error: deleteError,
    setError: setDeleteError,
  } = useAllAnalysesDeletion();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  // 'all' means everything was deleted but the total was unknown.
  const [deletedCount, setDeletedCount] = useState<number | 'all' | null>(null);
  // With a History window, /history only counts what is visible, so the real total is unknown until everything is deleted.
  const knownCount =
    historyDays === null || deletedCount !== null ? count : null;

  const openDeleteDialog = useCallback(() => {
    setDeleteError(null);
    setIsDialogOpen(true);
  }, [setDeleteError]);

  const closeDeleteDialog = useCallback(() => {
    if (isDeleting) return;
    setDeleteError(null);
    setIsDialogOpen(false);
  }, [isDeleting, setDeleteError]);

  const handleDeleteConfirm = useCallback(async () => {
    const removed = knownCount;
    const ok = await removeAll();
    if (!ok) return;
    setIsDialogOpen(false);
    setDeletedCount(removed ?? 'all');
    setCount(0);
  }, [knownCount, removeAll]);

  return (
    <>
      <div className="mb-7">
        <PageHeader
          eyebrow="Datos"
          title="Cuenta y plan"
          subtitle="Consulta tu cuenta y gestiona tus datos personales. Tienes control total sobre la información que VeriTrust guarda sobre ti."
        />
      </div>

      <div className="flex flex-col gap-5">
        <PlanCard />

        <McpCard />

        <AccountSummaryCard totalCount={count} historyDays={historyDays} />

        <ThemeCard />

        <ExportDataCard
          totalCount={knownCount}
          isExporting={isExporting}
          errorMessage={exportError}
          onExport={handleExport}
        />

        <DangerZoneCard
          totalCount={knownCount}
          deletedCount={deletedCount}
          onRequestDelete={openDeleteDialog}
        />
      </div>

      <DeleteAllDialog
        open={isDialogOpen}
        count={knownCount}
        isConfirming={isDeleting}
        errorMessage={deleteError}
        onConfirm={handleDeleteConfirm}
        onCancel={closeDeleteDialog}
      />
    </>
  );
}
