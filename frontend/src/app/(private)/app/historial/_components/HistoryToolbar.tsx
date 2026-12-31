import { useTranslations } from 'next-intl';
import CalendarIcon from '@/assets/Calendar';
import CrossIcon from '@/assets/Cross';
import FunnelIcon from '@/assets/Funnel';
import Magnifier from '@/assets/Magnifier';
import SortIcon from '@/assets/Sort';
import ThumbtackIcon from '@/assets/Thumbtack';
import type {
  DateRangeFilter,
  PinnedFilter,
  SortOrder,
  SourceTypeFilter,
  StatusFilter,
} from '@/lib/historyQuery';
import FilterSelect from './FilterSelect';
import FiltersPanel from './FiltersPanel';

const SOURCE_TYPES: SourceTypeFilter[] = ['all', 'text', 'url', 'file'];
const STATUSES: StatusFilter[] = ['all', 'done', 'pending', 'failed'];
const SORT_ORDERS: SortOrder[] = [
  'recent',
  'oldest',
  'credibility_high',
  'credibility_low',
];

// The API's own limit for a search.
const MAX_SEARCH_LENGTH = 200;

interface HistoryToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sourceTypeFilter: SourceTypeFilter;
  onSourceTypeChange: (value: SourceTypeFilter) => void;
  statusFilter: StatusFilter;
  onStatusChange: (value: StatusFilter) => void;
  dateRangeFilter: DateRangeFilter;
  onDateRangeChange: (value: DateRangeFilter) => void;
  pinnedFilter: PinnedFilter;
  onPinnedChange: (value: PinnedFilter) => void;
  sortOrder: SortOrder;
  onSortChange: (value: SortOrder) => void;
  disabled?: boolean;
}

// History search and filters, whose state lives in useHistoryFilters (the URL).
export default function HistoryToolbar({
  searchQuery,
  onSearchChange,
  sourceTypeFilter,
  onSourceTypeChange,
  statusFilter,
  onStatusChange,
  dateRangeFilter,
  onDateRangeChange,
  pinnedFilter,
  onPinnedChange,
  sortOrder,
  onSortChange,
  disabled = false,
}: HistoryToolbarProps) {
  const t = useTranslations('history');
  const tCommon = useTranslations('common');
  const tType = useTranslations('analysis.type');
  const tStatus = useTranslations('status');

  const sourceTypeOptions = SOURCE_TYPES.map(value => ({
    value,
    label: value === 'all' ? t('allTypes') : tType(value),
  }));
  const statusOptions = STATUSES.map(value => ({
    value,
    label: value === 'all' ? t('allStatuses') : tStatus(value),
  }));
  const dateRangeOptions: { value: DateRangeFilter; label: string }[] = [
    { value: 'all', label: t('allDates') },
    { value: '7d', label: t('lastDays', { days: 7 }) },
    { value: '30d', label: t('lastDays', { days: 30 }) },
    { value: '90d', label: t('lastDays', { days: 90 }) },
  ];
  const pinnedOptions: { value: PinnedFilter; label: string }[] = [
    { value: 'all', label: t('pinnedAll') },
    { value: 'pinned', label: t('pinned') },
    { value: 'unpinned', label: t('unpinned') },
  ];
  const sortOptions = SORT_ORDERS.map(value => ({
    value,
    label: t(`sortBy.${value}`),
  }));

  const activeCount = [
    sourceTypeFilter,
    statusFilter,
    dateRangeFilter,
    pinnedFilter,
  ].filter(value => value !== 'all').length;

  return (
    <div className="relative mb-4 flex flex-wrap items-center gap-2.5">
      <label
        className={`relative flex h-11.5 min-w-0 flex-[1_1_100%] items-center gap-2.75 rounded-xl border border-line-strong bg-card px-3.5 text-faint transition focus-within:border-primary focus-within:ring-1 focus-within:ring-primary lg:flex-1 ${disabled ? 'opacity-50' : ''}`}
      >
        <Magnifier className="size-4.5 shrink-0 text-faint" aria-hidden />
        <input
          type="text"
          value={searchQuery}
          maxLength={MAX_SEARCH_LENGTH}
          onChange={e => onSearchChange(e.target.value)}
          disabled={disabled}
          placeholder={t('search')}
          className="min-w-0 flex-1 border-none bg-transparent text-sm text-ink outline-none placeholder:text-faint disabled:cursor-not-allowed"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label={tCommon('clearSearch')}
            className="grid size-6 shrink-0 place-items-center rounded-lg transition hover:bg-primary/8 hover:text-body"
          >
            <CrossIcon className="size-3.75" />
          </button>
        ) : null}
      </label>

      <FiltersPanel activeCount={activeCount}>
        <FilterSelect
          value={sourceTypeFilter}
          onChange={onSourceTypeChange}
          options={sourceTypeOptions}
          icon={<FunnelIcon className="size-4" aria-hidden />}
          ariaLabel={t('filterType')}
          disabled={disabled}
        />

        <FilterSelect
          value={statusFilter}
          onChange={onStatusChange}
          options={statusOptions}
          icon={<FunnelIcon className="size-4" aria-hidden />}
          ariaLabel={t('filterStatus')}
          disabled={disabled}
        />

        <FilterSelect
          value={dateRangeFilter}
          onChange={onDateRangeChange}
          options={dateRangeOptions}
          icon={<CalendarIcon className="size-4" aria-hidden />}
          ariaLabel={t('filterDate')}
          disabled={disabled}
        />

        {/* Pinning is in every Plan, so its filter stays open when the other tools are locked. */}
        <FilterSelect
          value={pinnedFilter}
          onChange={onPinnedChange}
          options={pinnedOptions}
          icon={<ThumbtackIcon className="size-4" aria-hidden />}
          ariaLabel={t('filterPinned')}
        />
      </FiltersPanel>

      <FilterSelect
        value={sortOrder}
        onChange={onSortChange}
        options={sortOptions}
        icon={<SortIcon className="size-4" aria-hidden />}
        ariaLabel={t('sort')}
        alignList="right"
        className="min-w-0 flex-1 lg:flex-none"
        disabled={disabled}
      />
    </div>
  );
}
