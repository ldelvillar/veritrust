import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '@/test/intl';
import StatsStrip from './StatsStrip';

const KPIS = {
  total_analyses: 48,
  reliable_rate: 44,
  average_credibility: 60,
  week_over_week_delta: 10,
  active_alerts: 20,
  average_evidence_coverage: 80,
};

describe('StatsStrip', () => {
  it.each([
    [10, '+10% esta semana'],
    [-25, '-25% esta semana'],
  ])('shows a weekly change of %d with its sign', (delta, text) => {
    renderWithIntl(
      <StatsStrip kpis={{ ...KPIS, week_over_week_delta: delta }} />
    );

    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('leaves out an unchanged week and an unknown credibility', () => {
    renderWithIntl(
      <StatsStrip
        kpis={{ ...KPIS, week_over_week_delta: 0, average_credibility: null }}
      />
    );

    expect(screen.queryByText(/esta semana/)).not.toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
