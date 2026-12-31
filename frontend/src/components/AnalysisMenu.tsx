'use client';

import { useTranslations } from 'next-intl';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import ThumbtackIcon from '@/assets/Thumbtack';
import ThumbtackOffIcon from '@/assets/ThumbtackOff';
import TrashIcon from '@/assets/Trash';
import UploadIcon from '@/assets/Upload';
import type { HistoryItem } from '@/lib/historyQuery';

// Room the menu needs below its button before it opens upwards.
const MENU_HEIGHT = 160;

export interface AnalysisMenuActions {
  onPin: (item: HistoryItem) => void;
  onShare?: (item: HistoryItem) => void;
  onDelete: (item: HistoryItem) => void;
}

// Open state of a row's menu, whose anchor is the button that toggles it.
export function useAnalysisMenu() {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);

  const toggle = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget;
    setAnchor(current => (current ? null : button));
  };

  const close = useCallback(
    (refocus: boolean) => {
      if (refocus) anchor?.focus();
      setAnchor(null);
    },
    [anchor]
  );

  return { anchor, toggle, close };
}

// Menu of an Analysis in a list, opened by its row's "more actions" button.
export default function AnalysisMenu({
  item,
  title,
  anchor,
  actions,
  onClose,
}: {
  item: HistoryItem;
  title: string;
  anchor: HTMLButtonElement;
  actions: AnalysisMenuActions;
  onClose: (refocus: boolean) => void;
}) {
  const t = useTranslations('sidebar');
  const tReport = useTranslations('report');
  const { onShare } = actions;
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
      {onShare && item.status === 'done' && (
        <button
          type="button"
          role="menuitem"
          onClick={run(onShare)}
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
