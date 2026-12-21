import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AnalyzedDate from './AnalyzedDate';

describe('AnalyzedDate', () => {
  it('shows the short date, with the full date and time on hover', () => {
    render(<AnalyzedDate at="2026-10-21T14:19:00Z" />);

    const time = screen.getByText('21 oct 2026', { exact: false });
    expect(time.closest('time')).toHaveAttribute(
      'title',
      'Analizado el 21 de octubre de 2026, 16:19 (hora de Madrid)'
    );
    expect(time.closest('time')).toHaveAttribute(
      'datetime',
      '2026-10-21T14:19:00.000Z'
    );
  });

  it('is announced as "Analizado el" to screen readers', () => {
    render(<AnalyzedDate at="2026-10-21T14:19:00Z" />);

    expect(
      screen.getByText('Analizado el', { selector: '.sr-only' })
    ).toBeInTheDocument();
  });

  it('keeps a late-evening finish on its own day', () => {
    render(<AnalyzedDate at="2026-10-21T21:30:00Z" />);

    expect(screen.getByRole('time')).toHaveTextContent('21 oct 2026');
    expect(screen.getByRole('time')).toHaveAttribute(
      'title',
      'Analizado el 21 de octubre de 2026, 23:30 (hora de Madrid)'
    );
  });

  it('uses the Madrid day even where UTC is still the day before', () => {
    render(<AnalyzedDate at="2026-12-21T23:30:00Z" />);

    expect(screen.getByRole('time')).toHaveTextContent('22 dic 2026');
  });

  it('reads the API timestamp, which has a space instead of the T', () => {
    render(<AnalyzedDate at="2026-12-21 23:30:00.123456+00:00" />);

    expect(screen.getByRole('time')).toHaveTextContent('22 dic 2026');
  });

  it.each([undefined, null, '', 'not a date'])('shows nothing for %j', at => {
    const { container } = render(<AnalyzedDate at={at} />);

    expect(container).toBeEmptyDOMElement();
  });
});
