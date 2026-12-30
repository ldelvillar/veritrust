import { act, fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NumberedSource } from '@/lib/evidence';
import { renderWithIntl } from '@/test/intl';
import ClaimCard from './ClaimCard';
import type { ClaimType, SourceType } from './types';

const claim: ClaimType = {
  text: 'La vitamina C previene el resfriado.',
  excerpt: 'previene el resfriado',
  label: 'falsa',
  confidence: 0.8,
  verdict: 'fake',
};

const uncertain: ClaimType = {
  ...claim,
  label: 'incierta',
  verdict: 'uncertain',
};

function numbered(
  number: number,
  stance: 'supports' | 'contradicts' | 'inconclusive',
  fields: Partial<SourceType> = {}
): NumberedSource {
  return {
    number,
    source: {
      title: `Vitamin C study ${number}`,
      url: `https://doi.org/10.1000/${number}`,
      database: 'pubmed',
      source: 'Cochrane Database Syst Rev',
      year: '2013',
      study_type: 'systematic_review',
      quote: null,
      quote_es: null,
      statements: [{ claim_index: 0, text: 'x', stance }],
      ...fields,
    },
  };
}

function renderCard(
  props: Partial<Parameters<typeof ClaimCard>[0]> = {}
): void {
  renderWithIntl(
    <ClaimCard
      claim={claim}
      claimIndex={0}
      sources={[]}
      sourcesKnown
      inText={false}
      {...props}
    />
  );
}

describe('ClaimCard', () => {
  it('links back to its excerpt when it is marked in the text', () => {
    renderCard({ claimIndex: 2, inText: true });

    expect(screen.getByRole('article')).toHaveAttribute('id', 'claim-2');
    expect(
      screen.getByRole('link', { name: 'Ver en el texto' })
    ).toHaveAttribute('href', '#claim-2-text');
  });

  it('has no link back when its excerpt is not marked', () => {
    renderCard();

    expect(screen.queryByRole('link', { name: 'Ver en el texto' })).toBeNull();
  });

  it('counts its sources by stance instead of showing a confidence', () => {
    renderCard({
      sources: [numbered(1, 'contradicts'), numbered(2, 'inconclusive')],
    });

    expect(screen.getByText('1 fuente en contra')).toBeInTheDocument();
    expect(screen.getByText('1 no concluyente')).toBeInTheDocument();
    expect(screen.queryByText(/de confianza/)).toBeNull();
  });

  it('opens an uncertain claim with why it stayed uncertain', () => {
    renderCard({
      claim: { ...uncertain, why: 'Un ensayo encontró mejora y otro no.' },
      sources: [numbered(1, 'supports'), numbered(2, 'contradicts')],
    });

    expect(
      screen.getByText('Las fuentes se contradicen.').parentElement
    ).toHaveTextContent(
      'Las fuentes se contradicen. Ninguna postura tiene ventaja suficiente.'
    );
  });

  it('says an uncertain claim has no sources only when the report searched for them', () => {
    renderCard({ claim: uncertain });
    expect(screen.getByText('Sin fuentes')).toBeInTheDocument();
    expect(
      screen.getByText('No tenemos fuentes sobre esta afirmación.')
    ).toBeInTheDocument();
  });

  it('says nothing about missing sources in a report from before sources existed', () => {
    renderCard({ claim: uncertain, sourcesKnown: false });

    expect(screen.queryByText('Sin fuentes')).toBeNull();
    expect(screen.queryByText(/No tenemos fuentes/)).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Evidencia' })).toBeNull();
  });

  it('shows each source by its title, with its study type next to journal, year and database', () => {
    renderCard({
      sources: [
        numbered(1, 'contradicts'),
        numbered(2, 'contradicts', {
          study_type: null,
          source: null,
          year: null,
          database: 'europepmc',
        }),
      ],
    });

    const rows = within(
      screen.getByRole('list', { name: 'Fuentes sobre esta afirmación' })
    ).getAllByRole('listitem');
    expect(
      within(rows[0]).getByRole('link', {
        name: '[1] Vitamin C study 1 (se abre en una pestaña nueva)',
      })
    ).toHaveAttribute('href', 'https://doi.org/10.1000/1');
    expect(rows[0]).toHaveTextContent(
      'Revisión sistemáticaCochrane Database Syst Rev · 2013 · vía PubMed'
    );
    expect(rows[1]).toHaveTextContent(
      'Tipo de estudio no indicadovía Europe PMC'
    );
  });

  describe('copy', () => {
    const writeText = vi.fn();

    beforeEach(() => {
      writeText.mockReset();
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });
    });

    it('copies the claim as plain text and says it did', async () => {
      writeText.mockResolvedValueOnce(undefined);
      renderCard({ sources: [numbered(2, 'contradicts')] });

      await act(async () =>
        fireEvent.click(
          screen.getByRole('button', { name: 'Copiar afirmación 1' })
        )
      );

      expect(writeText).toHaveBeenCalledWith(
        expect.stringContaining(
          'Veredicto: Falso (1 fuente en contra)\n\nFuentes:\n[2] Vitamin C study 2.'
        )
      );
      expect(screen.getByRole('status')).toHaveTextContent('Copiado');
    });

    it('says when the clipboard refused the text', async () => {
      writeText.mockRejectedValueOnce(new Error('denied'));
      renderCard();

      await act(async () =>
        fireEvent.click(screen.getByRole('button', { name: /^Copiar/ }))
      );

      expect(screen.getByRole('status')).toHaveTextContent('No se pudo copiar');
    });

    it('is left out of the printed report', () => {
      renderCard();

      expect(
        screen.getByRole('button', { name: /^Copiar/ }).parentElement
      ).toHaveClass('print:hidden');
    });
  });
});
