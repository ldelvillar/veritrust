import {
  stanceForClaim,
  type NumberedSource,
  type Stance,
} from '@/lib/evidence';
import {
  DATABASE_LABEL,
  STUDY_TYPE_LABEL,
  VERDICT_LABEL,
  pluralize,
} from './format';
import type { ClaimType } from './types';

export type StanceKey = NonNullable<Stance> | 'unjudged';

type StanceCounts = Record<StanceKey, number>;

// Wording of each Stance in the count, where only the first one names its noun.
const STANCE_COUNT: { key: StanceKey; first: string[]; rest: string[] }[] = [
  {
    key: 'contradicts',
    first: ['fuente en contra', 'fuentes en contra'],
    rest: ['en contra', 'en contra'],
  },
  {
    key: 'supports',
    first: ['fuente a favor', 'fuentes a favor'],
    rest: ['a favor', 'a favor'],
  },
  {
    key: 'inconclusive',
    first: ['fuente no concluyente', 'fuentes no concluyentes'],
    rest: ['no concluyente', 'no concluyentes'],
  },
  {
    key: 'unjudged',
    first: ['fuente sin valorar', 'fuentes sin valorar'],
    rest: ['sin valorar', 'sin valorar'],
  },
];

export interface DoubtReason {
  lead: string;
  rest: string;
}

export interface ClaimSummary {
  // As in «1 fuente en contra · 1 no concluyente», one item per Stance present.
  countItems: { key: StanceKey; label: string }[];
  doubt: DoubtReason | null;
}

// Why an uncertain claim stayed uncertain, or null when it is not uncertain or the report predates Sources.
function doubtReason(
  claim: ClaimType,
  counts: StanceCounts,
  total: number,
  sourcesKnown: boolean
): DoubtReason | null {
  if (claim.verdict !== 'uncertain') return null;
  if (total === 0) {
    return sourcesKnown
      ? {
          lead: 'No tenemos fuentes sobre esta afirmación.',
          rest: 'Eso no significa que no existan estudios.',
        }
      : null;
  }
  if (counts.supports > 0 && counts.contradicts > 0) {
    return {
      lead: 'Las fuentes se contradicen.',
      rest: 'Ninguna postura tiene ventaja suficiente.',
    };
  }
  if (
    counts.inconclusive > 0 &&
    counts.supports === 0 &&
    counts.contradicts === 0
  ) {
    return counts.inconclusive === 1
      ? {
          lead: 'Hay un estudio, pero no es concluyente.',
          rest: 'No permite confirmarla ni descartarla.',
        }
      : {
          lead: 'Hay estudios, pero no son concluyentes.',
          rest: 'No permiten confirmarla ni descartarla.',
        };
  }
  // Sources on one side alone never leave a claim uncertain, and unrated ones were never weighed, so there is no reason to state.
  return null;
}

// A claim's Source count by Stance, where a Source the judge did not rule on is unjudged, and why it is uncertain if it is.
export function summarizeClaim(
  claim: ClaimType,
  claimIndex: number,
  sources: NumberedSource[],
  sourcesKnown: boolean
): ClaimSummary {
  const counts: StanceCounts = {
    contradicts: 0,
    supports: 0,
    inconclusive: 0,
    unjudged: 0,
  };
  for (const { source } of sources) {
    counts[stanceForClaim(source, claimIndex) ?? 'unjudged'] += 1;
  }
  const countItems = STANCE_COUNT.filter(({ key }) => counts[key] > 0).map(
    ({ key, first, rest }, i) => {
      const [one, many] = i === 0 ? first : rest;
      return { key, label: pluralize(counts[key], one, many) };
    }
  );
  return {
    countItems,
    doubt: doubtReason(claim, counts, sources.length, sourcesKnown),
  };
}

// Plain text of a claim for the clipboard: claim, verdict, Source count, why, and Sources with links, without quotes.
export function claimCopyText(
  claim: ClaimType,
  sources: NumberedSource[],
  { countItems, doubt }: ClaimSummary,
  sourcesKnown: boolean
): string {
  const count = countItems.map(item => item.label).join(', ');
  const countNote = count || (sourcesKnown ? 'sin fuentes' : '');
  const references = sources.map(({ source, number }) => {
    const studyType = source.study_type && STUDY_TYPE_LABEL[source.study_type];
    const details = [source.source, source.year].filter(Boolean).join(', ');
    const origin = `${details || DATABASE_LABEL[source.database]}${studyType ? ` (${studyType.toLowerCase()})` : ''}`;
    // Database titles often end in a full stop already, so it is not doubled.
    const title = source.title.replace(/\.+$/, '');
    return `[${number}] ${title}. ${origin}. ${source.url}`;
  });

  return [
    `Afirmación: «${claim.text}»`,
    `Veredicto: ${VERDICT_LABEL[claim.verdict]}${countNote ? ` (${countNote})` : ''}`,
    ...(doubt ? [`Motivo: ${doubt.lead} ${doubt.rest}`] : []),
    ...(claim.why ? [`Por qué: ${claim.why}`] : []),
    ...(references.length ? ['', 'Fuentes:', ...references] : []),
    '',
    'Verificado con VeriTrust',
  ].join('\n');
}
