import type { paths } from '@/types/api';

type HistoryParams = NonNullable<
  paths['/history']['get']['parameters']['query']
>;
type ExportParams = NonNullable<
  paths['/history/export']['get']['parameters']['query']
>;

export type HistoryPayload =
  paths['/history']['get']['responses']['200']['content']['application/json'];
export type HistoryItem = HistoryPayload['items'][number];

export type SourceTypeFilter = NonNullable<HistoryParams['source_type']>;
export type VerdictFilter = NonNullable<HistoryParams['verdict']>;
export type StatusFilter = NonNullable<HistoryParams['status']>;
export type DateRangeFilter = NonNullable<HistoryParams['date_range']>;
export type SortOrder = NonNullable<HistoryParams['sort']>;
export type PinnedFilter = NonNullable<HistoryParams['pinned']>;

export interface HistoryFilters {
  search: string;
  sourceType: SourceTypeFilter;
  verdict: VerdictFilter;
  status: StatusFilter;
  dateRange: DateRangeFilter;
  pinned: PinnedFilter;
  sort: SortOrder;
}

export const PAGE_SIZE = 10;

export const PENDING_HISTORY_PATH = '/history/pending';

export const DEFAULT_HISTORY_FILTERS: HistoryFilters = {
  search: '',
  sourceType: 'all',
  verdict: 'all',
  status: 'all',
  dateRange: 'all',
  pinned: 'all',
  sort: 'recent',
};

// Each contract value once, so satisfies fails if the backend adds or removes one.
const SOURCE_TYPES = {
  all: true,
  text: true,
  file: true,
  url: true,
} satisfies Record<SourceTypeFilter, true>;
const VERDICTS = {
  all: true,
  real: true,
  fake: true,
  mixed: true,
  uncertain: true,
} satisfies Record<VerdictFilter, true>;
const STATUSES = {
  all: true,
  pending: true,
  done: true,
  failed: true,
} satisfies Record<StatusFilter, true>;
const DATE_RANGES = {
  all: true,
  '7d': true,
  '30d': true,
  '90d': true,
} satisfies Record<DateRangeFilter, true>;
const PINNED = {
  all: true,
  pinned: true,
  unpinned: true,
} satisfies Record<PinnedFilter, true>;
const SORTS = {
  recent: true,
  oldest: true,
  credibility_high: true,
  credibility_low: true,
} satisfies Record<SortOrder, true>;

type ParamReader = Pick<URLSearchParams, 'get'>;

function parseParam<T extends string>(
  value: string | null,
  allowed: Record<T, true>,
  fallback: T
): T {
  return value !== null && Object.hasOwn(allowed, value)
    ? (value as T)
    : fallback;
}

// A value outside the contract in the URL falls back to the default instead of reaching the backend.
export function parseHistoryFilters(params: ParamReader): HistoryFilters {
  const defaults = DEFAULT_HISTORY_FILTERS;
  return {
    search: (params.get('search') ?? '').trim(),
    sourceType: parseParam(
      params.get('source_type'),
      SOURCE_TYPES,
      defaults.sourceType
    ),
    verdict: parseParam(params.get('verdict'), VERDICTS, defaults.verdict),
    status: parseParam(params.get('status'), STATUSES, defaults.status),
    dateRange: parseParam(
      params.get('date_range'),
      DATE_RANGES,
      defaults.dateRange
    ),
    pinned: parseParam(params.get('pinned'), PINNED, defaults.pinned),
    sort: parseParam(params.get('sort'), SORTS, defaults.sort),
  };
}

export function parseHistoryPage(params: ParamReader): number {
  const page = Number.parseInt(params.get('page') ?? '1', 10);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

function withSearch(
  endpoint: string,
  query: Record<string, string | number>,
  search: string
): string {
  const params = new URLSearchParams(
    Object.entries(query).map(([key, value]) => [key, String(value)])
  );
  if (search) params.set('search', search);
  return `${endpoint}?${params.toString()}`;
}

function filterParams(
  filters: HistoryFilters
): Required<Omit<HistoryParams, 'search' | 'page' | 'page_size'>> {
  return {
    source_type: filters.sourceType,
    verdict: filters.verdict,
    status: filters.status,
    date_range: filters.dateRange,
    pinned: filters.pinned,
    sort: filters.sort,
  };
}

export function historyPath(
  filters: HistoryFilters,
  page: number,
  pageSize: number = PAGE_SIZE
): string {
  const query: Required<Omit<HistoryParams, 'search'>> = {
    page,
    page_size: pageSize,
    ...filterParams(filters),
  };
  return withSearch('/history', query, filters.search);
}

// A link to the History page with only the filters that differ from the default, as its URL keeps them.
export function historyPagePath(
  changes: Partial<Omit<HistoryFilters, 'search'>>
): string {
  const defaults: Record<string, string> = filterParams(
    DEFAULT_HISTORY_FILTERS
  );
  const chosen = filterParams({ ...DEFAULT_HISTORY_FILTERS, ...changes });
  const params = new URLSearchParams(
    Object.entries(chosen).filter(([name, value]) => defaults[name] !== value)
  );
  const query = params.toString();
  return query ? `/app/historial?${query}` : '/app/historial';
}

export function historyExportPath(filters: HistoryFilters): string {
  const query: Required<Omit<ExportParams, 'search'>> = {
    source_type: filters.sourceType,
    verdict: filters.verdict,
    status: filters.status,
    date_range: filters.dateRange,
    pinned: filters.pinned,
    sort: filters.sort,
  };
  return withSearch('/history/export', query, filters.search);
}

// Only done analyses are exported, so «En curso» or «Fallido» have nothing to export.
export function isExportable(status: StatusFilter): boolean {
  return status === 'all' || status === 'done';
}

// The query the server preloads, whose initialData the client only reuses when its path matches.
export const INITIAL_HISTORY_PATH = historyPath(DEFAULT_HISTORY_FILTERS, 1);

// The menu's own keys, since sharing the History's would void its server preload.
export const RECENT_HISTORY_PATH = historyPath(
  { ...DEFAULT_HISTORY_FILTERS, pinned: 'unpinned' },
  1,
  5
);

// The menu shows this many pinned analyses and links to the rest in the History.
export const PINNED_MENU_LIMIT = 10;
export const PINNED_HISTORY_PATH = historyPath(
  { ...DEFAULT_HISTORY_FILTERS, pinned: 'pinned' },
  1,
  PINNED_MENU_LIMIT
);
export const PINNED_HISTORY_PAGE = historyPagePath({ pinned: 'pinned' });
