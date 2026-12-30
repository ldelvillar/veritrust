import {
  stanceForClaim,
  type NumberedSource,
  type Stance,
} from '@/lib/evidence';
import { DATABASE_LABEL } from './format';
import type { Translator } from '@/i18n/translator';
import type { ClaimType } from './types';

type ReportTranslator = Translator<'report'>;

export type StanceKey = NonNullable<Stance> | 'unjudged';

type StanceCounts = Record<StanceKey, number>;

// Order of each Stance in the count, where only the first one names its noun.
const STANCE_ORDER: StanceKey[] = [
  'contradicts',
  'supports',
  'inconclusive',
  'unjudged',
];

// Names a pair of texts under `report.doubt`.
export type DoubtReason =
  'noSources' | 'split' | 'oneInconclusive' | 'inconclusive';

export interface ClaimSummary {
  // One item per Stance present, as in «1 fuente en contra · 1 no concluyente».
  countItems: { key: StanceKey; count: number }[];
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
    return sourcesKnown ? 'noSources' : null;
  }
  if (counts.supports > 0 && counts.contradicts > 0) {
    return 'split';
  }
  if (
    counts.inconclusive > 0 &&
    counts.supports === 0 &&
    counts.contradicts === 0
  ) {
    return counts.inconclusive === 1 ? 'oneInconclusive' : 'inconclusive';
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
  const countItems = STANCE_ORDER.filter(key => counts[key] > 0).map(key => ({
    key,
    count: counts[key],
  }));
  return {
    countItems,
    doubt: doubtReason(claim, counts, sources.length, sourcesKnown),
  };
}

// Wording of a claim's Source count, one text per Stance.
export function countLabels(
  countItems: ClaimSummary['countItems'],
  t: ReportTranslator
): string[] {
  return countItems.map(({ key, count }, i) =>
    t(`${i === 0 ? 'stanceFirst' : 'stanceRest'}.${key}`, { count })
  );
}

// Plain text of a claim for the clipboard: claim, verdict, Source count, why, and Sources with links, without quotes.
export function claimCopyText(
  claim: ClaimType,
  sources: NumberedSource[],
  { countItems, doubt }: ClaimSummary,
  sourcesKnown: boolean,
  t: ReportTranslator,
  tVerdict: Translator<'verdict'>
): string {
  const count = countLabels(countItems, t).join(', ');
  const countNote = count || (sourcesKnown ? t('copy.noSources') : '');
  const references = sources.map(({ source, number }) => {
    const studyType = source.study_type && t(`studyType.${source.study_type}`);
    const details = [source.source, source.year].filter(Boolean).join(', ');
    const origin = `${details || DATABASE_LABEL[source.database]}${studyType ? ` (${studyType})` : ''}`;
    // Database titles often end in a full stop already, so it is not doubled.
    const title = source.title.replace(/\.+$/, '');
    return `[${number}] ${title}. ${origin}. ${source.url}`;
  });
  const verdict = `${tVerdict(claim.verdict)}${countNote ? ` (${countNote})` : ''}`;

  return [
    t('copy.claim', { text: claim.text }),
    t('copy.verdict', { verdict }),
    ...(doubt
      ? [
          t('copy.reason', {
            text: `${t(`doubt.${doubt}.lead`)} ${t(`doubt.${doubt}.rest`)}`,
          }),
        ]
      : []),
    ...(claim.why ? [t('copy.why', { text: claim.why })] : []),
    ...(references.length ? ['', t('copy.sources'), ...references] : []),
    '',
    t('copy.signature'),
  ].join('\n');
}
