import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ClaimCard from './ClaimCard';
import type { ClaimType } from './types';

const claim: ClaimType = {
  text: 'La vitamina C previene el resfriado.',
  excerpt: 'previene el resfriado',
  label: 'falsa',
  confidence: 0.8,
  verdict: 'fake',
};

describe('ClaimCard', () => {
  it('links back to its excerpt when it is marked in the text', () => {
    render(
      <ClaimCard
        claim={claim}
        claimIndex={2}
        sources={[]}
        showEvidence={false}
        inText
      />
    );

    expect(screen.getByRole('article')).toHaveAttribute('id', 'claim-2');
    expect(
      screen.getByRole('link', { name: 'Ver en el texto' })
    ).toHaveAttribute('href', '#claim-2-text');
  });

  it('has no link back when its excerpt is not marked', () => {
    render(
      <ClaimCard
        claim={claim}
        claimIndex={2}
        sources={[]}
        showEvidence={false}
        inText={false}
      />
    );

    expect(screen.queryByRole('link', { name: 'Ver en el texto' })).toBeNull();
  });
});
