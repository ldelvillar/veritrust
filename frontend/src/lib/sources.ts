import type { useFormatter } from 'next-intl';
import { DATABASE_LABEL } from '@/components/analysis-result/format';
import type { Database } from '@/components/analysis-result/types';

type SourceUse = 'literature' | 'medicines';

/** What each database an Analysis searches holds, where medicine records are only searched for claims that name one. */
export const SOURCE_USE: Record<Database, SourceUse> = {
  pubmed: 'literature',
  europepmc: 'literature',
  openfda: 'medicines',
  cima: 'medicines',
};

/** Public name of each database, with the agency for the one readers know by it. */
export const SOURCE_NAME: Record<Database, string> = {
  ...DATABASE_LABEL,
  cima: `${DATABASE_LABEL.cima} (AEMPS)`,
};

/** Every database, in the order they are shown. */
export const SOURCES = Object.keys(SOURCE_USE) as Database[];

const namesFor = (use: SourceUse) =>
  SOURCES.filter(db => SOURCE_USE[db] === use).map(db => SOURCE_NAME[db]);

/** Values of the messages that name the sources, joined as the formatter's language does. */
export function sourceValues(format: ReturnType<typeof useFormatter>) {
  const all = SOURCES.map(db => SOURCE_NAME[db]);

  return {
    literature: format.list(namesFor('literature')),
    medicines: format.list(namesFor('medicines')),
    sources: format.list(all),
    sourceTags: all.join(', '),
  };
}
