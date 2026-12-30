'use client';

import { useTranslations } from 'next-intl';
import type { Verdict } from '@/components/analysis-result/types';
import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import DotsIcon from '@/assets/Dots';
import UploadIcon from '@/assets/Upload';
import Spinner from '@/assets/Spinner';
import ThumbtackIcon from '@/assets/Thumbtack';
import ThumbtackOffIcon from '@/assets/ThumbtackOff';
import TrashIcon from '@/assets/Trash';
import {
  getAnalysisTitle,
  getStatusKey,
  VERDICT_META,
  type AnalysisStatusKey,
} from '@/components/analysis-result/format';
import type { HistoryItem } from '@/lib/historyQuery';

// Short windows only fit this many recent analyses without pushing the menu footer.
const COMPACT_LIMIT = 3;

// Room the row menu needs below its button before it opens upwards.
const MENU_HEIGHT = 160;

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

function RowMenu({
  item,
  title,
  anchor,
  actions,
  onClose,
}: {
  item: HistoryItem;
  title: string;
  anchor: HTMLButtonElement;
  actions: MenuAnalysisActions;
  onClose: (refocus: boolean) => void;
}) {
  const t = useTranslations('sidebar');
  const tReport = useTranslations('report');
  const menuRef = useRef<HTMLDivElement>(null);
  const [position] = useState(() => {
    const rect = anchor.getBoundingClientRect();
    const up = rect.bottom + MENU_HEIGHT > window.innerHeight;
    return { top: up ? rect.top - 4 : rect.bottom + 4, left: rect.right, up };
  });

  useEffect(() => {
    const menu = menuRef.current;
    const close = () => onClose(false);
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!menu?.contains(target) && !anchor.contains(target)) close();
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    menu?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [anchor, onClose]);

  // Keys act only while focus is inside the menu, so the rest of the page keeps its own.
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose(true);
      return;
    }
    // Back on the row's button first, so Tab moves on from there and not from the portal.
    if (event.key === 'Tab') {
      onClose(true);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [
      ...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const last = items.length - 1;
    const next =
      event.key === 'ArrowDown'
        ? index >= last
          ? 0
          : index + 1
        : index <= 0
          ? last
          : index - 1;
    items[next]?.focus();
  };

  // Focus moved to another control closes the menu; a null target is a click Safari does not focus, so it stays.
  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (!next || event.currentTarget.contains(next) || next === anchor) return;
    onClose(false);
  };

  // Focus goes back to the row's button, and a dialog the action opens then takes it; a pin moves the row, losing it.
  const run = (action: (item: HistoryItem) => void) => () => {
    onClose(true);
    action(item);
  };

  const itemClass =
    'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm leading-tight font-medium transition focus-visible:outline-2 focus-visible:-outline-offset-2';

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={t('actions', { title })}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
      style={{ top: position.top, left: position.left }}
      className={`fixed z-60 min-w-46 rounded-xl border border-line bg-card p-1.5 shadow-xl ${
        position.up
          ? '-translate-x-full -translate-y-full'
          : '-translate-x-full'
      }`}
    >
      <button
        type="button"
        role="menuitem"
        onClick={run(actions.onPin)}
        className={`${itemClass} text-body hover:bg-surface focus-visible:bg-surface focus-visible:outline-primary`}
      >
        {item.pinned ? (
          <ThumbtackOffIcon className="size-4 shrink-0 text-muted" />
        ) : (
          <ThumbtackIcon className="size-4 shrink-0 text-muted" />
        )}
        {item.pinned ? t('unpin') : t('pin')}
      </button>
      {item.status === 'done' && (
        <button
          type="button"
          role="menuitem"
          onClick={run(actions.onShare)}
          className={`${itemClass} text-body hover:bg-surface focus-visible:bg-surface focus-visible:outline-primary`}
        >
          <UploadIcon className="size-4 shrink-0 text-muted" />
          {tReport('share')}
        </button>
      )}
      <div role="separator" className="mx-0.5 my-1 h-px bg-line" />
      <button
        type="button"
        role="menuitem"
        onClick={run(actions.onDelete)}
        className={`${itemClass} text-danger-ink hover:bg-danger-soft focus-visible:bg-danger-soft focus-visible:outline-danger-ink`}
      >
        <TrashIcon className="size-4 shrink-0" />
        {tReport('delete')}
      </button>
    </div>,
    document.body
  );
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
        <RowMenu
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
