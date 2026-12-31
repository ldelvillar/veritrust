'use client';

import { useTranslations } from 'next-intl';
import type { Verdict } from '@/components/analysis-result/types';
import Link from 'next/link';
import { useCallback, useId, useState, type ReactNode } from 'react';
import DotsIcon from '@/assets/Dots';
import Spinner from '@/assets/Spinner';
import AnalysisMenu from '@/components/AnalysisMenu';
import {
  getAnalysisTitle,
  getStatusKey,
  VERDICT_META,
  type AnalysisStatusKey,
} from '@/components/analysis-result/format';
import type { HistoryItem } from '@/lib/historyQuery';

// Short windows only fit this many recent analyses without pushing the menu footer.
const COMPACT_LIMIT = 3;

export interface MenuAnalysisActions {
  onPin: (item: HistoryItem) => void;
  onShare: (item: HistoryItem) => void;
  onDelete: (item: HistoryItem) => void;
}

function dotFor(item: HistoryItem): {
  className: string;
  label: `status.${AnalysisStatusKey}` | `verdict.${Verdict}`;
} {
  const statusKey = getStatusKey(item);
  if (statusKey)
    return {
      className: statusKey === 'pending' ? 'bg-faint' : 'bg-line-strong',
      label: `status.${statusKey}`,
    };
  return {
    className: VERDICT_META[item.verdict].solid,
    label: `verdict.${item.verdict}`,
  };
}

function AnalysisRow({
  item,
  actions,
  onNavigate,
  className,
}: {
  item: HistoryItem;
  actions: MenuAnalysisActions;
  onNavigate?: () => void;
  className?: string;
}) {
  const t = useTranslations();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const open = anchor !== null;
  const title = getAnalysisTitle(item, t('report.untitled'));
  const dot = dotFor(item);
  const isPending = item.status === 'pending';

  const closeMenu = useCallback(
    (refocus: boolean) => {
      if (refocus) anchor?.focus();
      setAnchor(null);
    },
    [anchor]
  );

  return (
    <li
      data-open={open || undefined}
      className={`group relative ${className ?? ''}`}
    >
      <Link
        href={`/app/analisis/${item.analysis_id}`}
        onClick={onNavigate}
        title={title}
        className={`flex items-center gap-3 rounded-lg py-2 pr-10 pl-3.5 text-sm font-medium text-body transition group-hover:bg-surface group-data-open:bg-surface ${
          isPending ? '[@media(hover:none)]:pr-17' : ''
        }`}
      >
        <span
          aria-hidden="true"
          className={`size-2 shrink-0 rounded-full ${dot.className}`}
        />
        <span className="sr-only">{`${t(dot.label)}:`}</span>{' '}
        <span className="min-w-0 flex-1 overflow-hidden mask-r-from-[calc(100%-1.75rem)] whitespace-nowrap">
          {title}
        </span>
      </Link>
      <button
        type="button"
        aria-label={t('sidebar.moreActions', { title })}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={event => {
          const button = event.currentTarget;
          setAnchor(current => (current ? null : button));
        }}
        className="absolute top-1/2 right-1.5 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100 group-data-open:bg-line-strong group-data-open:text-ink group-data-open:opacity-100 hover:bg-line-strong hover:text-ink focus-visible:opacity-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent [@media(hover:none)]:opacity-100"
      >
        <DotsIcon className="size-4" />
      </button>
      {isPending && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-1.5 grid size-7 -translate-y-1/2 place-items-center text-primary transition group-focus-within:opacity-0 group-hover:opacity-0 group-data-open:opacity-0 [@media(hover:none)]:right-8.5 [@media(hover:none)]:opacity-100"
        >
          <Spinner className="size-4 animate-spin motion-reduce:animate-none" />
        </span>
      )}
      {anchor && (
        <AnalysisMenu
          item={item}
          title={title}
          anchor={anchor}
          actions={actions}
          onClose={closeMenu}
        />
      )}
    </li>
  );
}

interface MenuAnalysesProps {
  label: string;
  items: HistoryItem[];
  actions: MenuAnalysisActions;
  onNavigate?: () => void;
  headerAction?: ReactNode;
  emptyText?: string;
  compact?: boolean;
}

export default function MenuAnalyses({
  label,
  items,
  actions,
  onNavigate,
  headerAction,
  emptyText,
  compact = false,
}: MenuAnalysesProps) {
  const labelId = useId();
  return (
    <section aria-labelledby={labelId}>
      <div className="flex items-center justify-between px-3 pt-6 pb-2 text-xs font-bold tracking-[0.13em] text-faint uppercase">
        <span id={labelId}>{label}</span>
        {headerAction}
      </div>
      {items.length === 0 ? (
        <p className="px-3.5 py-2 text-sm text-muted">{emptyText}</p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {items.map((item, index) => (
            <AnalysisRow
              key={item.analysis_id}
              item={item}
              actions={actions}
              onNavigate={onNavigate}
              className={
                compact && index >= COMPACT_LIMIT
                  ? '[@media(max-height:760px)]:hidden'
                  : undefined
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}
