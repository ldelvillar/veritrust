'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentType, SVGProps } from 'react';
import Chevron from '@/assets/Chevron';
import Button from '@/components/Button';

export type MenuAction = {
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  title?: string;
  danger?: boolean;
} & ({ onSelect: () => void } | { href: string });

// The report's less frequent actions, folded under one button so the header stays short.
export default function ActionsMenu({ actions }: { actions: MenuAction[] }) {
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
    `flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition focus:outline-none ${
      danger
        ? 'text-danger-ink hover:bg-danger-soft focus:bg-danger-soft'
        : 'text-body hover:bg-surface focus:bg-surface'
    }`;

  return (
    <div ref={wrapper} className="relative">
      <Button
        ref={trigger}
        variant="soft"
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
        aria-controls={panelId}
      >
        Más acciones
        <Chevron
          className={`transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </Button>
      {/* A disclosure of plain buttons and links, so Tab reaches each action. */}
      <ul
        id={panelId}
        hidden={!open}
        className="absolute top-full right-0 z-30 mt-2 w-56 rounded-xl border border-line bg-white p-1.5 shadow-lg"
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
