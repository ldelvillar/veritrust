import type { paths } from '@/types/api';

type ResultType =
  paths['/analysis/{analysis_id}']['get']['responses']['200']['content']['application/json'];
type ClaimType = NonNullable<ResultType['claims']>[number];
type SourceType = NonNullable<ResultType['sources']>[number];
type Database = SourceType['database'];
export type Stance = NonNullable<SourceType['statements']>[number]['stance'];

export interface ClaimEvidence {
  claim: ClaimType;
  sources: SourceType[];
}

export interface GroupedEvidence {
  groups: ClaimEvidence[];
  unmatched: SourceType[];
}

/** Stance of a Source on a specific claim, resolved by the `claim_index` the investigator attaches to each `statement`. */
export function stanceForClaim(source: SourceType, claimIndex: number): Stance {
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

/** How many Sources each searched database gave, those with Sources first and then those without, each in the searched order. */
export function countByDatabase(
  searched: Database[],
  sources: SourceType[]
): { database: Database; count: number }[] {
  const counts = searched.map(database => ({
    database,
    count: sources.filter(source => source.database === database).length,
  }));
  return [
    ...counts.filter(({ count }) => count > 0),
    ...counts.filter(({ count }) => count === 0),
  ];
}
