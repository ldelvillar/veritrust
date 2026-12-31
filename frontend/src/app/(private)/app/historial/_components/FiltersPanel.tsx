import { useTranslations } from 'next-intl';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import FunnelIcon from '@/assets/Funnel';

interface FiltersPanelProps {
  activeCount: number;
  children: ReactNode;
}

// Button that shows or hides the less used History filters, with how many are active.
export default function FiltersPanel({
  activeCount,
  children,
}: FiltersPanelProps) {
  const t = useTranslations('history');
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  // An open select inside handles Escape first, and marks it as handled.
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || event.defaultPrevented || !open) return;
    setOpen(false);
    buttonRef.current?.focus();
  };

  // A null target is a click Safari does not focus or a list that closes, so the panel stays.
  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next && !event.currentTarget.contains(next)) setOpen(false);
  };

  return (
    <div
      ref={rootRef}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
      className="min-w-0 flex-1 lg:relative lg:flex-none"
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(current => !current)}
        className={`flex h-11.5 w-full cursor-pointer items-center justify-center gap-2.25 rounded-xl border bg-card px-3.5 text-sm font-semibold whitespace-nowrap transition-colors duration-150 hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          open
            ? 'border-primary text-primary ring-1 ring-primary'
            : 'border-line-strong text-body'
        }`}
      >
        <FunnelIcon className="size-4 shrink-0" aria-hidden />
        {t('filters')}{' '}
        {activeCount > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary-soft px-1.5 text-xs font-bold text-primary tabular-nums">
            {activeCount}
          </span>
        )}
      </button>
      {open && (
        <div
          id={panelId}
          role="group"
          aria-label={t('filters')}
          className="absolute inset-x-0 top-full z-30 mt-2 flex flex-col gap-2.5 rounded-xl border border-line bg-card p-3 shadow-xl lg:right-0 lg:left-auto lg:w-72"
        >
          {children}
        </div>
      )}
    </div>
  );
}
