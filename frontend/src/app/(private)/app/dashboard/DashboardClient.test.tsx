import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useApiQuery } from '@/hooks/useApiQuery';
import { renderWithIntl } from '@/test/intl';
import DashboardClient from './DashboardClient';
import type { DashboardPayload } from './_components/types';

vi.mock('@/hooks/useApiQuery', () => ({ useApiQuery: vi.fn() }));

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
  // 90 days up to 30 September, with analyses only 14 days before the end.
  trend: Array.from({ length: 90 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 8, i - 59)).toISOString().slice(0, 10),
    total: i === 75 ? 3 : 0,
    average_credibility: i === 75 ? 60 : null,
  })),
  source_breakdown: [],
  domain_breakdown: [],
  alerts: [],
};

describe('DashboardClient', () => {
  it('cuts the chosen range from the loaded trend and leaves the other figures', async () => {
    vi.mocked(useApiQuery).mockReturnValue({
      data: PAYLOAD,
      error: null,
      isLoading: false,
      refetch: vi.fn(),
    });
    renderWithIntl(<DashboardClient initialData={PAYLOAD} />);
    expect(
      screen.getByText('Sin datos de tendencia todavía.')
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: '30d' }));

    expect(
      screen.getByRole('heading', { name: 'Últimos 30 días' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /^Análisis por día\. 16 sept: 3/ })
    ).toBeInTheDocument();
    expect(screen.getByText('80%')).toBeInTheDocument();
  });
});
