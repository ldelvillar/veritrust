import { describe, expect, it } from 'vitest';
import type { NumberedSource } from '@/lib/evidence';
import { claimCopyText, summarizeClaim } from './claimEvidence';
import type { ClaimType, SourceType } from './types';

type Stance = 'supports' | 'contradicts' | 'inconclusive' | null;

function source(
  number: number,
  stance: Stance,
  fields: Partial<SourceType> = {}
): NumberedSource {
  return {
    number,
    source: {
      title: `Study ${number}`,
      url: `https://doi.org/10.1000/${number}`,
      database: 'pubmed',
      source: 'Journal',
      year: '2020',
      study_type: 'rct',
      quote: 'A quoted sentence.',
      quote_es: 'Una frase citada.',
      statements: [{ claim_index: 0, text: 'x', stance }],
      ...fields,
    },
  };
}

const claim = (verdict: ClaimType['verdict'], why?: string): ClaimType => ({
  text: 'El magnesio mejora el sueño.',
  excerpt: null,
  label: 'incierta',
  confidence: 0.5,
  verdict,
  why,
});

const labels = (sources: NumberedSource[], claimIndex = 0) =>
  summarizeClaim(claim('fake'), claimIndex, sources, true).countItems.map(
    item => item.label
  );

describe('stance count', () => {
  it('names the noun only on the first stance, against before for before inconclusive', () => {
    expect(
      labels([source(1, 'inconclusive'), source(2, 'contradicts')])
    ).toEqual(['1 fuente en contra', '1 no concluyente']);
    expect(
      labels([
        source(1, 'supports'),
        source(2, 'supports'),
        source(3, 'inconclusive'),
        source(4, 'inconclusive'),
      ])
    ).toEqual(['2 fuentes a favor', '2 no concluyentes']);
    expect(labels([source(1, 'inconclusive')])).toEqual([
      '1 fuente no concluyente',
    ]);
  });

  it('counts a source the judge did not rule on as unrated', () => {
    expect(labels([source(1, null), source(2, null)])).toEqual([
      '2 fuentes sin valorar',
    ]);
  });

  it("reads each source's stance on this claim, not on another", () => {
    const other = source(1, 'supports', {
      statements: [
        { claim_index: 0, text: 'x', stance: 'contradicts' },
        { claim_index: 1, text: 'y', stance: 'supports' },
      ],
    });
    expect(labels([other], 1)).toEqual(['1 fuente a favor']);
  });
});

describe('doubt reason', () => {
  const reason = (sources: NumberedSource[], known = true) =>
    summarizeClaim(claim('uncertain'), 0, sources, known).doubt;

  it('says there are no sources without implying a search found nothing', () => {
    expect(reason([])).toEqual({
      lead: 'No tenemos fuentes sobre esta afirmación.',
      rest: 'Eso no significa que no existan estudios.',
    });
  });

  it('says nothing about missing sources in a report from before sources existed', () => {
    expect(reason([], false)).toBeNull();
  });

  it('says the studies are inconclusive, in the singular for one', () => {
    expect(reason([source(1, 'inconclusive')])?.lead).toBe(
      'Hay un estudio, pero no es concluyente.'
    );
    expect(
      reason([source(1, 'inconclusive'), source(2, 'inconclusive')])
    ).toEqual({
      lead: 'Hay estudios, pero no son concluyentes.',
      rest: 'No permiten confirmarla ni descartarla.',
    });
  });

  it('says the sources contradict each other, also in a near tie', () => {
    const split = {
      lead: 'Las fuentes se contradicen.',
      rest: 'Ninguna postura tiene ventaja suficiente.',
    };
    expect(reason([source(1, 'supports'), source(2, 'contradicts')])).toEqual(
      split
    );
    expect(
      reason([
        source(1, 'supports'),
        source(2, 'supports'),
        source(3, 'contradicts'),
        source(4, 'inconclusive'),
      ])
    ).toEqual(split);
  });

  it('does not call sources the judge never rated inconclusive', () => {
    expect(reason([source(1, null), source(2, null)])).toBeNull();
    expect(reason([source(1, 'inconclusive'), source(2, null)])?.lead).toBe(
      'Hay un estudio, pero no es concluyente.'
    );
  });

  it('gives no reason for a claim that is not uncertain', () => {
    expect(summarizeClaim(claim('fake'), 0, [], true).doubt).toBeNull();
  });
});

describe('claim copy text', () => {
  const copyText = (c: ClaimType, sources: NumberedSource[], known: boolean) =>
    claimCopyText(c, sources, summarizeClaim(c, 0, sources, known), known);

  it('has the claim, verdict, count, reason, why and linked sources, without quotes or doubled full stops', () => {
    const sources = [
      source(1, 'supports'),
      source(3, 'contradicts', {
        title: 'Study 3.',
        source: null,
        year: null,
        study_type: null,
        database: 'europepmc',
      }),
    ];
    const text = copyText(
      claim('uncertain', 'Un ensayo encontró mejora y otro no.'),
      sources,
      true
    );

    expect(text).toBe(
      [
        'Afirmación: «El magnesio mejora el sueño.»',
        'Veredicto: Dudoso (1 fuente en contra, 1 a favor)',
        'Motivo: Las fuentes se contradicen. Ninguna postura tiene ventaja suficiente.',
        'Por qué: Un ensayo encontró mejora y otro no.',
        '',
        'Fuentes:',
        '[1] Study 1. Journal, 2020 (ensayo aleatorizado). https://doi.org/10.1000/1',
        '[3] Study 3. Europe PMC. https://doi.org/10.1000/3',
        '',
        'Verificado con VeriTrust',
      ].join('\n')
    );
    expect(text).not.toContain('frase citada');
    expect(text).not.toContain('quoted sentence');
  });

  it('says a claim has no sources only when the report searched for them', () => {
    const copy = (sourcesKnown: boolean) =>
      copyText(claim('uncertain'), [], sourcesKnown).split('\n');

    expect(copy(true)).toEqual([
      'Afirmación: «El magnesio mejora el sueño.»',
      'Veredicto: Dudoso (sin fuentes)',
      'Motivo: No tenemos fuentes sobre esta afirmación. Eso no significa que no existan estudios.',
      '',
      'Verificado con VeriTrust',
    ]);
    expect(copy(false)).toEqual([
      'Afirmación: «El magnesio mejora el sueño.»',
      'Veredicto: Dudoso',
      '',
      'Verificado con VeriTrust',
    ]);
  });
});
