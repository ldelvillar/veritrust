import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useApiQuery } from '@/hooks/useApiQuery';
import { renderWithIntl } from '@/test/intl';
import DashboardClient from './DashboardClient';
import type { DashboardPayload } from './_components/types';

vi.mock('@/hooks/useApiQuery', () => ({ useApiQuery: vi.fn() }));

const refetch = vi.fn();

const PAYLOAD: DashboardPayload = {
  status: 'success',
  kpis: {
    total_analyses: 48,
    reliable_rate: 100,
    average_credibility: 60,
    week_over_week_delta: 0,
    active_alerts: 0,
    average_evidence_coverage: 80,
  },
  verdict_distribution: { real: 48, uncertain: 0, mixed: 0, fake: 0 },
  trend: [{ date: '2026-09-01', total: 3, average_credibility: 60 }],
  source_breakdown: [],
  domain_breakdown: [],
  alerts: [],
};

// The first range has data, and any other one answers with the given error or keeps loading.
function mockRanges(error: Error | null) {
  vi.mocked(useApiQuery).mockImplementation((_path, options) => {
    const data = options?.fallbackData ?? null;
    return {
      data,
      error: data ? null : error,
      isLoading: !data && !error,
      refetch,
    };
  });
}

describe('DashboardClient', () => {
  beforeEach(() => vi.clearAllMocks());

  it('keeps the other figures when a range fails, and retries it', async () => {
    mockRanges(new Error('500'));
    renderWithIntl(<DashboardClient initialData={PAYLOAD} />);

    await userEvent.click(screen.getByRole('radio', { name: '30d' }));

    expect(useApiQuery).toHaveBeenLastCalledWith(
      '/dashboard/summary?trend_days=30',
      expect.anything()
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'No se pudieron cargar las métricas de este periodo'
    );
    expect(screen.getByText('Análisis totales')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(refetch).toHaveBeenCalledOnce();
  });

  it('keeps figures newer than the page load when a range fails', async () => {
    const newer = {
      ...PAYLOAD,
      kpis: { ...PAYLOAD.kpis, total_analyses: 50 },
    };
    vi.mocked(useApiQuery).mockImplementation((_path, options) => ({
      data: options?.fallbackData ? newer : null,
      error: options?.fallbackData ? null : new Error('500'),
      isLoading: false,
      refetch,
    }));
    const empty = {
      ...PAYLOAD,
      kpis: { ...PAYLOAD.kpis, total_analyses: 0 },
    };
    renderWithIntl(<DashboardClient initialData={empty} />);

    await userEvent.click(screen.getByRole('radio', { name: '30d' }));

    expect(screen.getByText('50')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('never shows the previous trend under the title of a loading range', async () => {
    mockRanges(null);
    renderWithIntl(<DashboardClient initialData={PAYLOAD} />);
    expect(screen.getAllByRole('img')).toHaveLength(2);

    await userEvent.click(screen.getByRole('radio', { name: '90d' }));

    expect(
      screen.getByRole('heading', { name: 'Últimos 90 días' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});
