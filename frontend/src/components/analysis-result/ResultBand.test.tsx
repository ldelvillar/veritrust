import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '@/test/intl';
import ResultBand from './ResultBand';
import type { ClaimType, ReportView } from './types';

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

const claim = (verdict: ClaimType['verdict']): ClaimType => ({
  text: 'Una afirmación.',
  excerpt: null,
  label: verdict,
  confidence: 0.6,
  verdict,
});

function renderUnscored(
  verdict: 'mixed' | 'uncertain',
  claims: ClaimType['verdict'][]
) {
  renderWithIntl(
    <ResultBand
      result={{
        ...report,
        verdict,
        credibility: null,
        claims: claims.map(claim),
      }}
    />
  );
  return screen.getByRole('region', { name: 'Veredicto' });
}

describe('verdict band', () => {
  it("shows the report's own headline under the verdict label", () => {
    renderWithIntl(<ResultBand result={report} />);

    expect(
      screen.getByRole('heading', {
        name: 'La vitamina C en dosis altas no previene el resfriado',
      })
    ).toBeInTheDocument();
    expect(screen.getByText('Falso')).toBeInTheDocument();
    expect(screen.queryByText(/Las fuentes médicas del informe/)).toBeNull();
  });

  it("falls back to the verdict's generic headline when the report has none", () => {
    renderWithIntl(<ResultBand result={{ ...report, headline: null }} />);

    expect(
      screen.getByRole('heading', { name: 'Contenido falso' })
    ).toBeInTheDocument();
    expect(screen.queryByText(/Las fuentes médicas del informe/)).toBeNull();
  });

  it('keeps the score and the claims meter for a scored verdict', () => {
    renderWithIntl(
      <ResultBand
        result={{ ...report, claims: [claim('fake'), claim('fake')] }}
      />
    );

    expect(
      screen.getByRole('img', { name: 'Puntuación de credibilidad: 20 de 100' })
    ).toBeInTheDocument();
    expect(screen.getByText('2 afirmaciones')).toBeInTheDocument();
  });

  it('counts the false claims of a mixed report in place of a score', () => {
    const band = renderUnscored('mixed', ['real', 'fake', 'real']);

    expect(band).toHaveTextContent('1 de 3 afirmaciones es falsa');
    expect(band).toHaveTextContent('1 falsa, 2 verdaderas');
    expect(within(band).queryByText('Sin puntuación')).toBeNull();
    expect(within(band).queryByText('3 afirmaciones')).toBeNull();
    expect(within(band).getByRole('tooltip').textContent).toMatch(
      /^Un contenido parcialmente falso no tiene puntuación/
    );
    expect(
      within(band).getByRole('button', {
        name: 'Por qué este informe no tiene puntuación',
      })
    ).toBeInTheDocument();
  });

  it('counts the unconfirmed claims of an uncertain report', () => {
    const band = renderUnscored('uncertain', [
      'uncertain',
      'uncertain',
      'real',
    ]);

    expect(band).toHaveTextContent('2 de 3 afirmaciones sin confirmar');
    expect(band).toHaveTextContent('2 sin confirmar, 1 verdadera');
    expect(band).toHaveTextContent('Ninguna se ha clasificado como falsa.');
    expect(within(band).getByRole('tooltip').textContent).toMatch(
      /^Un contenido dudoso no tiene puntuación/
    );
  });

  it('says none could be confirmed when no claim of an uncertain report is true', () => {
    const band = renderUnscored('uncertain', ['uncertain', 'uncertain']);

    expect(band).toHaveTextContent(
      'Ninguna de las 2 afirmaciones se ha podido confirmar'
    );
  });

  it('counts the single claim of an uncertain report', () => {
    const band = renderUnscored('uncertain', ['uncertain']);

    expect(band).toHaveTextContent('1 afirmación sin confirmar');
    expect(band).toHaveTextContent('No se ha clasificado como falsa.');
  });

  it('only says no claim is false when none is', () => {
    const band = renderUnscored('uncertain', ['uncertain', 'fake']);

    expect(band).not.toHaveTextContent('clasificado como falsa');
  });

  it('keeps the unscored score panel for an uncertain report without claims', () => {
    renderWithIntl(
      <ResultBand
        result={{ ...report, verdict: 'uncertain', credibility: null }}
      />
    );

    expect(screen.getByText('Sin puntuación')).toBeInTheDocument();
  });
});
