import type { ReactNode } from 'react';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/test/intl';
import AlertsCard from './AlertsCard';
import type { DashboardAlertItem } from './types';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

function alert(overrides: Partial<DashboardAlertItem>): DashboardAlertItem {
  return {
    id: '1',
    title: 'Lejía diluida y COVID',
    label: 'falsa',
    confidence: 0.8,
    created_at: '2026-10-01T10:00:00Z',
    verdict: 'fake',
    credibility: 20,
    ...overrides,
  };
}

describe('AlertsCard', () => {
  it('shows a false alert with its Credibility', () => {
    renderWithIntl(<AlertsCard items={[alert({})]} />);

    expect(screen.getByText('Lejía diluida y COVID')).toBeInTheDocument();
    expect(screen.getByText('Falso')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
  });

  it('shows a partly false alert with no Credibility instead of zero', () => {
    renderWithIntl(
      <AlertsCard
        items={[
          alert({
            label: 'parcialmente falsa',
            verdict: 'mixed',
            credibility: null,
          }),
        ]}
      />
    );

    expect(screen.getByText('Parcialmente falso')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('says there are no alerts instead of an empty list', () => {
    renderWithIntl(<AlertsCard items={[]} />);

    expect(screen.getByText('No hay alertas por ahora.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
