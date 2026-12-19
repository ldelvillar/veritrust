import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ResultBand from './ResultBand';
import type { ReportView } from './types';

const report: ReportView = {
  source_type: 'text',
  input_text: 'La vitamina C en dosis altas previene el resfriado.',
  input_url: null,
  title: 'Vitamina C y resfriado',
  headline: 'La vitamina C en dosis altas no previene el resfriado',
  searched_databases: null,
  label: 'falsa',
  confidence: 0.8,
  evidence_coverage: 1,
  verdict: 'fake',
  credibility: 20,
  confidence_level: 'medium',
  status: 'done',
  created_at: '2026-12-18T00:00:00+00:00',
};

describe('verdict band', () => {
  it("shows the report's own headline under the verdict label", () => {
    render(<ResultBand result={report} />);

    expect(
      screen.getByRole('heading', {
        name: 'La vitamina C en dosis altas no previene el resfriado',
      })
    ).toBeInTheDocument();
    expect(screen.getByText('Falso')).toBeInTheDocument();
    expect(screen.queryByText(/Las fuentes médicas del informe/)).toBeNull();
  });

  it("falls back to the verdict's generic headline when the report has none", () => {
    render(<ResultBand result={{ ...report, headline: null }} />);

    expect(
      screen.getByRole('heading', { name: 'Contenido falso' })
    ).toBeInTheDocument();
    expect(screen.queryByText(/Las fuentes médicas del informe/)).toBeNull();
  });
});
