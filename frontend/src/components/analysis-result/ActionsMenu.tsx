'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentType, ReactNode, SVGProps } from 'react';
import Chevron from '@/assets/Chevron';

export type MenuAction = {
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  title?: string;
  danger?: boolean;
} & ({ onSelect: () => void } | { href: string });

// The report's actions, folded under a chevron beside its title.
export default function ActionsMenu({
  actions,
  children,
}: {
  actions: MenuAction[];
  children?: ReactNode;
}) {
  const t = useTranslations('report');
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const itemClass = (danger?: boolean) =>
    `flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition focus-visible:outline-2 focus-visible:-outline-offset-2 ${
      danger
        ? 'text-danger-ink hover:bg-danger-soft focus:bg-danger-soft focus-visible:outline-danger-ink'
        : 'text-body hover:bg-surface focus:bg-surface focus-visible:outline-primary'
    }`;

  return (
    <div ref={wrapper} className="relative flex min-w-0 items-center gap-1">
      {children}
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t('moreActions')}
        className="grid size-7 shrink-0 place-items-center rounded-md text-muted transition hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary print:hidden"
      >
        <Chevron
          className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>
      {/* A disclosure of plain buttons and links, so Tab reaches each action. */}
      <ul
        id={panelId}
        hidden={!open}
        className="absolute top-full left-0 z-30 mt-2 w-56 rounded-xl border border-line bg-card p-1.5 shadow-lg"
      >
        {actions.map(action => {
          const content = (
            <>
              <action.Icon className="size-4 shrink-0" aria-hidden />
              {action.label}
            </>
          );
          return (
            <li key={action.label}>
              {'href' in action ? (
                <Link
                  href={action.href}
                  title={action.title}
                  className={itemClass(action.danger)}
                >
                  {content}
                </Link>
              ) : (
                <button
                  type="button"
                  title={action.title}
                  onClick={() => {
                    setOpen(false);
                    // The hidden item cannot get focus back from a dialog it opens, so the button takes it first.
                    trigger.current?.focus();
                    action.onSelect();
                  }}
                  className={itemClass(action.danger)}
                >
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
