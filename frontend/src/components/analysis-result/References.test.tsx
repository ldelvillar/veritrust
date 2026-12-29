import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { NumberedSource } from '@/lib/evidence';
import { renderWithIntl } from '@/test/intl';
import References from './References';

const reference: NumberedSource = {
  number: 1,
  source: {
    title: 'Vitamin C for preventing and treating the common cold',
    url: 'https://doi.org/10.1002/14651858.CD000980.pub4',
    database: 'pubmed',
    source: 'Cochrane Database Syst Rev',
    year: '2013',
    study_type: 'systematic_review',
    quote: null,
    quote_es: null,
    statements: null,
  },
};

describe('References', () => {
  it('lists a searched database without results and leaves out one never searched', () => {
    renderWithIntl(
      <References
        references={[reference]}
        searchedDatabases={['pubmed', 'openfda']}
      />
    );

    expect(
      screen.getByText('· 1 fuente · 2 bases consultadas')
    ).toBeInTheDocument();
    const databases = within(
      screen.getByRole('heading', { name: 'Bases consultadas' })
        .nextElementSibling as HTMLElement
    ).getAllByRole('listitem');
    expect(databases).toHaveLength(2);
    expect(databases[0]).toHaveTextContent('PubMed1 fuente');
    expect(databases[1]).toHaveTextContent(
      'openFDAConsultada, sin fuentes en el informe'
    );
  });

  it('lists the searched databases when no Source is shown', () => {
    renderWithIntl(
      <References references={[]} searchedDatabases={['pubmed']} />
    );

    expect(
      screen.getByText('· 0 fuentes · 1 base consultada')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Consultada, sin fuentes en el informe')
    ).toBeInTheDocument();
  });
});
