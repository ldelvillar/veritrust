import { DATABASE_MARK } from './format';
import type { Database } from './types';

const SIZE = {
  md: 'h-9 min-w-9 rounded-lg px-1.5',
  sm: 'h-7 min-w-7 rounded-md px-1',
};

// Tile with the database's short name in its colours, since the agencies' logos are not ours to use.
export default function DatabaseMark({
  database,
  size = 'md',
}: {
  database: Database;
  size?: keyof typeof SIZE;
}) {
  const mark = DATABASE_MARK[database];

  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 place-items-center text-2xs font-extrabold tracking-tight ${SIZE[size]} ${mark.className}`}
    >
      {mark.abbr}
    </span>
  );
}
