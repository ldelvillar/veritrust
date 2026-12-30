import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '@/test/intl';
import PrintHeader from './PrintHeader';

describe('PrintHeader', () => {
  it("dates the report on Madrid's day, not UTC's or the viewer's", () => {
    // 00:30 on the 22nd in Madrid, but still the 21st in UTC and in the test zone, America/Mexico_City.
    renderWithIntl(<PrintHeader createdAt="2026-10-21 22:30:00+00:00" />);

    expect(
      screen.getByText('Informe de credibilidad · 22 de octubre de 2026')
    ).toBeInTheDocument();
  });
});
