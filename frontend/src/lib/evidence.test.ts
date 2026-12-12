import { describe, expect, it } from 'vitest';
import type { ClaimType, SourceType } from '@/components/analysis-result/types';
import {
  citedReferences,
  countByDatabase,
  groupSourcesByClaim,
  numberEvidence,
  stanceForClaim,
  sharedStance,
} from './evidence';

type Stance = NonNullable<SourceType['statements']>[number]['stance'];

const claim = (text: string): ClaimType => ({
  text,
  label: 'verdadera',
  confidence: 0.9,
  verdict: 'real',
});
const source = (url: string, claimIndices: number[] | null): SourceType => ({
  title: `Paper ${url}`,
  url,
  database: 'pubmed',
  quote: null,
  quote_es: null,
  statements:
    claimIndices?.map(claim_index => ({
      claim_index,
      text: `claim ${claim_index}`,
      stance: null,
    })) ?? null,
});
const stanced = (
  url: string,
  statements: { claim_index: number; stance: Stance }[]
): SourceType => ({
  title: `Paper ${url}`,
  url,
  database: 'pubmed',
  quote: null,
  quote_es: null,
  statements: statements.map(s => ({ ...s, text: `claim ${s.claim_index}` })),
});

describe('groupSourcesByClaim', () => {
  it('nests a source under the claim it supports', () => {
    const { groups, unmatched } = groupSourcesByClaim(
      [claim('a'), claim('b')],
      [source('u1', [0])]
    );

    expect(groups[0].sources.map(s => s.url)).toEqual(['u1']);
    expect(groups[1].sources).toEqual([]);
    expect(unmatched).toEqual([]);
  });

  it('links a shared source to every claim it supports', () => {
    const { groups, unmatched } = groupSourcesByClaim(
      [claim('a'), claim('b')],
      [source('u1', [0, 1])]
    );

    expect(groups[0].sources.map(s => s.url)).toEqual(['u1']);
    expect(groups[1].sources.map(s => s.url)).toEqual(['u1']);
    expect(unmatched).toEqual([]);
  });

  it('sends sources whose claim index is out of range to unmatched', () => {
    const { groups, unmatched } = groupSourcesByClaim(
      [claim('a')],
      [source('u1', [4])]
    );

    expect(groups[0].sources).toEqual([]);
    expect(unmatched.map(s => s.url)).toEqual(['u1']);
  });

  it('treats empty or null statements as unmatched', () => {
    const { unmatched } = groupSourcesByClaim(
      [claim('a')],
      [source('u1', []), source('u2', null)]
    );

    expect(unmatched.map(s => s.url)).toEqual(['u1', 'u2']);
  });

  it('keeps two claims with identical text on their own evidence', () => {
    const { groups } = groupSourcesByClaim(
      [claim('misma frase'), claim('misma frase')],
      [source('u1', [0]), source('u2', [1])]
    );

    expect(groups[0].sources.map(s => s.url)).toEqual(['u1']);
    expect(groups[1].sources.map(s => s.url)).toEqual(['u2']);
  });

  it('keeps a claim with no evidence as an empty group', () => {
    const { groups } = groupSourcesByClaim([claim('a')], []);

    expect(groups).toHaveLength(1);
    expect(groups[0].sources).toEqual([]);
  });
});

describe('numberEvidence', () => {
  it('numbers sources in the order the claims show them, then the unmatched ones', () => {
    const first = source('u1', [1]);
    const second = source('u2', [0]);
    const loose = source('u3', null);
    const { groups, unmatched, references } = numberEvidence(
      groupSourcesByClaim([claim('a'), claim('b')], [first, second, loose])
    );

    expect(groups[0].sources).toEqual([{ source: second, number: 1 }]);
    expect(groups[1].sources).toEqual([{ source: first, number: 2 }]);
    expect(unmatched).toEqual([{ source: loose, number: 3 }]);
    expect(references.map(ref => ref.source)).toEqual([second, first, loose]);
  });

  it('gives a source shared by two claims one number and one reference', () => {
    const shared = source('u1', [0, 1]);
    const { groups, references } = numberEvidence(
      groupSourcesByClaim([claim('a'), claim('b')], [shared])
    );

    expect(groups[1].sources[0].number).toBe(1);
    expect(references).toHaveLength(1);
  });
});

describe('citedReferences', () => {
  it('maps stored positions to the report numbers, in report order', () => {
    const first = source('u1', [1]);
    const second = source('u2', [0]);
    const sources = [first, second];
    const { references } = numberEvidence(
      groupSourcesByClaim([claim('a'), claim('b')], sources)
    );

    // Position 0 is shown second, under claim b, so it reads as [2].
    expect(citedReferences([0, 1, 0], sources, references)).toEqual([
      { source: second, number: 1 },
      { source: first, number: 2 },
    ]);
  });

  it('skips positions no source holds', () => {
    const only = source('u1', [0]);
    const { references } = numberEvidence(
      groupSourcesByClaim([claim('a')], [only])
    );

    expect(citedReferences([-1, 4], [only], references)).toEqual([]);
  });
});

describe('stanceForClaim', () => {
  it('only reads the stance on the given claim, not on other claims', () => {
    const shared = stanced('u1', [
      { claim_index: 0, stance: 'supports' },
      { claim_index: 1, stance: 'contradicts' },
    ]);

    expect(stanceForClaim(shared, 1)).toBe('contradicts');
  });

  it('does not attribute a stance to a claim that only shares its text', () => {
    const judged = stanced('u1', [{ claim_index: 0, stance: 'supports' }]);

    expect(stanceForClaim(judged, 1)).toBeUndefined();
  });
});

describe('sharedStance', () => {
  it('gives the stance a source took on every claim', () => {
    const judged = stanced('u1', [
      { claim_index: 0, stance: 'contradicts' },
      { claim_index: 1, stance: 'contradicts' },
    ]);

    expect(sharedStance(judged, 2)).toBe('contradicts');
  });

  it('gives none when the source took different stances', () => {
    const judged = stanced('u1', [
      { claim_index: 0, stance: 'supports' },
      { claim_index: 1, stance: 'contradicts' },
    ]);

    expect(sharedStance(judged, 2)).toBeNull();
  });

  it('gives none when one stance is unresolved', () => {
    const judged = stanced('u1', [
      { claim_index: 0, stance: 'supports' },
      { claim_index: 1, stance: null },
    ]);

    expect(sharedStance(judged, 2)).toBeNull();
  });

  it('skips stances on a claim index no claim has', () => {
    const judged = stanced('u1', [
      { claim_index: -1, stance: 'contradicts' },
      { claim_index: 0, stance: 'supports' },
      { claim_index: 5, stance: 'contradicts' },
    ]);

    expect(sharedStance(judged, 2)).toBe('supports');
  });

  it('gives none for a source without statements', () => {
    expect(sharedStance(source('u1', null), 1)).toBeNull();
  });
});

describe('countByDatabase', () => {
  it('counts sources per database in order of first appearance', () => {
    const counts = countByDatabase([
      { ...source('u1', null), database: 'europepmc' },
      source('u2', null),
      { ...source('u3', null), database: 'europepmc' },
    ]);

    expect(counts).toEqual([
      { database: 'europepmc', count: 2 },
      { database: 'pubmed', count: 1 },
    ]);
  });
});
