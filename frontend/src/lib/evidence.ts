import type { paths } from '@/types/api';

type ResultType =
  paths['/analysis/{analysis_id}']['get']['responses']['200']['content']['application/json'];
type ClaimType = NonNullable<ResultType['claims']>[number];
type SourceType = NonNullable<ResultType['sources']>[number];
type Database = SourceType['database'];

export interface ClaimEvidence {
  claim: ClaimType;
  sources: SourceType[];
}

export interface GroupedEvidence {
  groups: ClaimEvidence[];
  unmatched: SourceType[];
}

export interface StanceSummary {
  supports: number;
  contradicts: number;
  inconclusive: number;
}

/** Stance of a Source on a specific claim, resolved by the `claim_index` the investigator attaches to each `statement`. */
export function stanceForClaim(
  source: SourceType,
  claimIndex: number
): string | null | undefined {
  return source.statements?.find(
    statement => statement.claim_index === claimIndex
  )?.stance;
}

/** Group each Source under every claim its `claim_index` points to, and the rest into `unmatched`. */
export function groupSourcesByClaim(
  claims: ClaimType[],
  sources: SourceType[]
): GroupedEvidence {
  const groups: ClaimEvidence[] = claims.map(claim => ({ claim, sources: [] }));
  const unmatched: SourceType[] = [];

  for (const source of sources) {
    const matchedIndices = new Set<number>();
    for (const statement of source.statements ?? []) {
      const index = statement.claim_index;
      // An out-of-range index has no claim to nest the Source under.
      if (index >= 0 && index < groups.length) matchedIndices.add(index);
    }

    if (matchedIndices.size === 0) {
      unmatched.push(source);
    } else {
      for (const index of matchedIndices) groups[index].sources.push(source);
    }
  }

  return { groups, unmatched };
}

export interface NumberedSource {
  source: SourceType;
  number: number;
}

export interface NumberedEvidence {
  groups: { claim: ClaimType; sources: NumberedSource[] }[];
  unmatched: NumberedSource[];
  references: NumberedSource[];
}

/** Number each Source once, in the order the report shows it: under its first claim, then the unmatched ones. */
export function numberEvidence({
  groups,
  unmatched,
}: GroupedEvidence): NumberedEvidence {
  const numbers = new Map<SourceType, number>();
  const references: NumberedSource[] = [];
  const numbered = (source: SourceType): NumberedSource => {
    let number = numbers.get(source);
    if (number === undefined) {
      number = numbers.size + 1;
      numbers.set(source, number);
      references.push({ source, number });
    }
    return { source, number };
  };

  return {
    groups: groups.map(group => ({
      claim: group.claim,
      sources: group.sources.map(numbered),
    })),
    unmatched: unmatched.map(numbered),
    references,
  };
}

/** References for Sources cited by their position in `sources`, in report order, skipping positions the report does not number. */
export function citedReferences(
  positions: number[],
  sources: SourceType[],
  references: NumberedSource[]
): NumberedSource[] {
  const cited = new Set(positions.map(position => sources[position]));
  return references.filter(reference => cited.has(reference.source));
}

/** Count every Stance the judge gave on the report's claims, one per Source and claim, skipping indices no claim card shows. */
export function summarizeAllStances(
  sources: SourceType[],
  claimCount: number
): StanceSummary {
  const summary: StanceSummary = {
    supports: 0,
    contradicts: 0,
    inconclusive: 0,
  };

  for (const source of sources) {
    for (const { claim_index, stance } of source.statements ?? []) {
      if (claim_index < 0 || claim_index >= claimCount) continue;
      if (stance === 'supports') summary.supports += 1;
      else if (stance === 'contradicts') summary.contradicts += 1;
      else if (stance === 'inconclusive') summary.inconclusive += 1;
    }
  }

  return summary;
}

/** How many Sources each database gave, in the order the databases first appear. */
export function countByDatabase(
  sources: SourceType[]
): { database: Database; count: number }[] {
  const counts = new Map<Database, number>();
  for (const source of sources) {
    counts.set(source.database, (counts.get(source.database) ?? 0) + 1);
  }
  return [...counts].map(([database, count]) => ({ database, count }));
}
