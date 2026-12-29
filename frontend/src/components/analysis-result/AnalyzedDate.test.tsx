import { screen } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IntlWrapper, renderWithIntl } from '@/test/intl';
import AnalyzedDate from './AnalyzedDate';

// The test zone is America/Mexico_City (UTC-6, no DST), set in vitest.config.ts.
describe('AnalyzedDate', () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows the short date in the viewer's zone, with the full date and time on hover", () => {
    renderWithIntl(<AnalyzedDate at="2026-10-21T22:19:00Z" />);

    const time = screen.getByRole('time');
    expect(time).toHaveTextContent('21 oct 2026');
    expect(time).toHaveAttribute(
      'title',
      'Analizado el 21 de octubre de 2026, 16:19'
    );
    expect(time).toHaveAttribute('datetime', '2026-10-21T22:19:00.000Z');
  });

  it('is announced with "Analizado el" to screen readers', () => {
    renderWithIntl(<AnalyzedDate at="2026-10-21T14:19:00Z" />);

    expect(
      screen.getByText('Analizado el 21 oct 2026', { selector: '.sr-only' })
    ).toBeInTheDocument();
  });

  it("keeps a late-evening finish on the viewer's own day, not UTC's next one", () => {
    renderWithIntl(<AnalyzedDate at="2026-10-22T03:30:00Z" />);

    expect(screen.getByRole('time')).toHaveTextContent('21 oct 2026');
    expect(screen.getByRole('time')).toHaveAttribute(
      'title',
      'Analizado el 21 de octubre de 2026, 21:30'
    );
  });

  it('reads the API timestamp, which has a space instead of the T', () => {
    renderWithIntl(<AnalyzedDate at="2026-12-21 23:30:00.123456+00:00" />);

    expect(screen.getByRole('time')).toHaveTextContent('21 dic 2026');
  });

  it('hydrates the server render without a mismatch, then shows the viewer’s zone', async () => {
    const at = '2026-10-21T22:30:00Z';
    const page = (
      <IntlWrapper>
        <AnalyzedDate at={at} />
      </IntlWrapper>
    );
    const html = renderToString(page);
    expect(html).toContain('22 oct 2026');
    expect(html).toContain('Analizado el 22 de octubre de 2026, 00:30');

    const recoverable = vi.fn();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    container.innerHTML = html;
    await act(async () => {
      hydrateRoot(container, page, {
        onRecoverableError: recoverable,
      });
    });

    expect(recoverable).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    expect(container.querySelector('time')).toHaveTextContent('21 oct 2026');
  });

  it.each([undefined, null, '', 'not a date'])('shows nothing for %j', at => {
    const { container } = renderWithIntl(<AnalyzedDate at={at} />);

    expect(container).toBeEmptyDOMElement();
  });
});
