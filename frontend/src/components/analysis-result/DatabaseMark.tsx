import { DATABASE_MARK } from './format';
import type { Database } from './types';

// Neutral tile with the database's short name, since the agencies' logos are not ours to use.
export default function DatabaseMark({ database }: { database: Database }) {
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-surface-subtle text-2xs font-bold tracking-tight text-muted"
    >
      {DATABASE_MARK[database]}
    </span>
  );
}
