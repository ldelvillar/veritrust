import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '@/test/intl';
import { CredibilityChart, VolumeChart } from './TrendCharts';

function trend(credibilities: (number | null)[]) {
  return credibilities.map((average_credibility, i) => ({
    date: `2026-09-0${i + 1}`,
    total: average_credibility === null ? 0 : 1,
    average_credibility,
  }));
}

describe('CredibilityChart', () => {
  it('breaks the line on days without credibility and marks the latest one', () => {
    const { container } = renderWithIntl(
      <CredibilityChart data={trend([50, 60, null, 70, 80, null])} />
    );

    const line = container.querySelector('path');
    expect(line?.getAttribute('d')?.match(/M/g)).toHaveLength(2);
    expect(screen.getAllByTestId('credibility-dot')).toHaveLength(1);
    expect(screen.getByText('80%')).toBeInTheDocument();
  });

  it('gives a dot to a day with no neighbour to draw a line to', () => {
    renderWithIntl(
      <CredibilityChart data={trend([50, null, 60, null, 70, 80])} />
    );

    expect(screen.getAllByTestId('credibility-dot')).toHaveLength(3);
  });
});

describe('VolumeChart', () => {
  it.each([
    [1, ['0', '1']],
    [5, ['0', '2', '4', '6']],
    [37, ['0', '10', '20', '30', '40']],
    [45, ['0', '20', '40', '60']],
  ])('uses round ticks that reach a busiest day of %d', (total, ticks) => {
    renderWithIntl(
      <VolumeChart
        data={[{ date: '2026-09-01', total, average_credibility: null }]}
      />
    );

    expect(screen.getAllByText(/^\d+$/).map(tick => tick.textContent)).toEqual(
      ticks
    );
  });

  it('describes each day with analyses to screen readers', () => {
    renderWithIntl(<VolumeChart data={trend([50, null, 60])} />);

    expect(
      screen.getByRole('img', {
        name: 'Análisis por día. 1 sept: 1 análisis; 3 sept: 1 análisis',
      })
    ).toBeInTheDocument();
  });
});
