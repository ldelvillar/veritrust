import { describe, expect, it } from 'vitest';
import type { ClaimType } from '@/components/analysis-result/types';
import { annotate } from './claimSpans';

const claim = (excerpt: string | null): ClaimType => ({
  text: `Afirmación: ${excerpt}`,
  excerpt,
  label: 'falsa',
  confidence: 0.8,
  verdict: 'fake',
});

const TEXT = 'El ajo cura el cáncer y el limón adelgaza, dicen.';

// Each segment as [text, claim index or null], to compare whole layouts at a glance.
function layout(text: string, excerpts: (string | null)[]) {
  const { segments, anchored } = annotate(text, excerpts.map(claim));
  expect(segments.map(segment => segment.text).join('')).toBe(text);
  return {
    segments: segments.map(segment => [segment.text, segment.claim ?? null]),
    anchored: [...anchored].sort(),
  };
}

describe('annotate', () => {
  it('marks each excerpt where it sits in the text', () => {
    expect(layout(TEXT, ['ajo cura el cáncer', 'el limón adelgaza'])).toEqual({
      segments: [
        ['El ', null],
        ['ajo cura el cáncer', 0],
        [' y ', null],
        ['el limón adelgaza', 1],
        [', dicen.', null],
      ],
      anchored: [0, 1],
    });
  });

  it.each([
    ['a null excerpt', null],
    ['an empty excerpt', ''],
    ['an excerpt the text lacks', 'el ajo previene la gripe'],
    ['an excerpt that differs in case', 'el ajo cura'],
  ])('leaves a claim with %s unmarked', (_, excerpt) => {
    expect(layout(TEXT, [excerpt, 'el limón adelgaza'])).toEqual({
      segments: [
        ['El ajo cura el cáncer y ', null],
        ['el limón adelgaza', 1],
        [', dicen.', null],
      ],
      anchored: [1],
    });
  });

  it('marks excerpts at the very start and end of the text', () => {
    expect(layout('Ajo cura todo', ['Ajo', 'todo'])).toEqual({
      segments: [
        ['Ajo', 0],
        [' cura ', null],
        ['todo', 1],
      ],
      anchored: [0, 1],
    });
  });

  it('marks the first occurrence of a repeated excerpt', () => {
    expect(layout('ajo y ajo', ['ajo'])).toEqual({
      segments: [
        ['ajo', 0],
        [' y ajo', null],
      ],
      anchored: [0],
    });
  });

  it('follows the text order, keeping each claim its own number', () => {
    expect(layout(TEXT, ['el limón adelgaza', 'ajo cura'])).toEqual({
      segments: [
        ['El ', null],
        ['ajo cura', 1],
        [' el cáncer y ', null],
        ['el limón adelgaza', 0],
        [', dicen.', null],
      ],
      anchored: [0, 1],
    });
  });

  it.each([
    ['partly overlaps', ['ajo cura el', 'cura el cáncer']],
    ['sits inside', ['ajo cura el cáncer', 'cura el']],
    ['is the same', ['ajo cura el cáncer', 'ajo cura el cáncer']],
  ])(
    'drops a later excerpt that %s an earlier one',
    (_, excerpts: string[]) => {
      const { segments, anchored } = layout(TEXT, excerpts);
      expect(anchored).toEqual([0]);
      expect(segments.filter(([, index]) => index !== null)).toEqual([
        [excerpts[0], 0],
      ]);
    }
  );

  it('keeps the earlier excerpt in the text when a lower claim overlaps it', () => {
    expect(layout(TEXT, ['cura el cáncer', 'ajo cura']).anchored).toEqual([1]);
  });

  it('keeps excerpts that touch without overlapping', () => {
    expect(layout('ajo cura', ['ajo', ' cura'])).toEqual({
      segments: [
        ['ajo', 0],
        [' cura', 1],
      ],
      anchored: [0, 1],
    });
  });

  it('leaves the text plain without claims', () => {
    expect(layout(TEXT, [])).toEqual({
      segments: [[TEXT, null]],
      anchored: [],
    });
  });
});
