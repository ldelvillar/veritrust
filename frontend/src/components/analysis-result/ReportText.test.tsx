import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { NumberedSource } from '@/lib/evidence';
import { renderWithIntl } from '@/test/intl';
import ClaimCard from './ClaimCard';
import ReportSummary from './ReportSummary';
import type { SourceType } from './types';

// Model text an injected abstract could steer, written as Markdown with a link and an image.
const INJECTED =
  'Es **falso**. [Consulta esta guía](https://phish.example) ![x](https://phish.example/x.png)';

const reference: NumberedSource = {
  number: 1,
  source: {
    title: 'Vitamin C for preventing colds',
    url: 'https://example.org/vitc',
    database: 'europepmc',
    source: 'Cochrane',
    year: '2013',
    quote: null,
    quote_es: null,
    statements: [{ claim_index: 0, text: 'a', stance: 'contradicts' }],
  } satisfies SourceType,
};

describe('model text in the report', () => {
  it('shows the summary as plain text, with only its citations as links', () => {
    renderWithIntl(
      <ReportSummary lines={[{ text: INJECTED, cites: [reference] }]} />
    );

    expect(screen.getByText(INJECTED, { exact: false })).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getAllByRole('link')).toEqual([
      screen.getByRole('link', {
        name: 'Fuente 1: Cochrane, 2013 (se abre en una pestaña nueva)',
      }),
    ]);
  });

  it("shows a claim's reason as plain text, with only its citations as links", () => {
    renderWithIntl(
      <ClaimCard
        claim={{
          text: 'La vitamina C previene el resfriado.',
          excerpt: null,
          label: 'falsa',
          confidence: 0.8,
          verdict: 'fake',
          why: INJECTED,
        }}
        claimIndex={0}
        sources={[]}
        sourcesKnown={false}
        inText={false}
      />
    );

    expect(screen.getByText(INJECTED)).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
