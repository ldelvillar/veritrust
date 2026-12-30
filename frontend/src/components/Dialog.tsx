'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ComponentType,
  type ReactNode,
  type RefObject,
  type SVGProps,
} from 'react';

const TONES = {
  primary: { badge: 'bg-primary/10', icon: 'text-primary' },
  danger: { badge: 'bg-danger-soft', icon: 'text-danger-ink' },
} as const;

interface DialogProps {
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  tone: keyof typeof TONES;
  title: string;
  description: ReactNode;
  // While its action runs the dialog cannot be dismissed.
  busy: boolean;
  initialFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
  error: string | null;
  actions: ReactNode;
  children?: ReactNode;
}

// Modal shell, open while mounted: the browser keeps focus inside and gives it back to the opener.
export default function Dialog({
  Icon,
  tone,
  title,
  description,
  busy,
  initialFocus,
  onClose,
  error,
  actions,
  children,
}: DialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dismiss = () => {
    if (!busy) onClose();
  };
  const dialogRef = useRef<HTMLDialogElement>(null);

  // A layout effect closes it before React removes it, since a removed dialog does not give focus back.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    initialFocus.current?.focus();
    return () => dialog?.close();
  }, [initialFocus]);

  // Buttons disabled while busy drop focus, so take it back once they work again.
  useEffect(() => {
    if (!busy && !dialogRef.current?.contains(document.activeElement))
      initialFocus.current?.focus();
  }, [busy, initialFocus]);

  // On the document, since disabling the focused button while busy leaves focus outside the dialog.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (!busy) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      closedby={busy ? 'none' : 'closerequest'}
      // Android's back gesture asks to close through this event.
      onCancel={event => {
        event.preventDefault();
        dismiss();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) dismiss();
      }}
      className="fixed inset-0 m-0 flex size-full max-h-none max-w-none items-center justify-center bg-scrim/50 p-4 backdrop:bg-transparent"
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-ink shadow-xl">
        <div className="flex items-start gap-4">
          <span
            className={`flex size-10 shrink-0 items-center justify-center rounded-full ${TONES[tone].badge}`}
          >
            <Icon className={`size-5 ${TONES[tone].icon}`} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-lg font-black tracking-tight text-ink"
            >
              {title}
            </h2>
            <p
              id={descriptionId}
              className="mt-1 text-sm font-medium text-muted"
            >
              {description}
            </p>
          </div>
        </div>
        {children}
        {error ? (
          <p
            role="alert"
            className="mt-4 text-sm font-semibold text-danger-ink"
          >
            {error}
          </p>
        ) : null}
        <div className="mt-6 flex justify-end gap-3">{actions}</div>
      </div>
    </dialog>
  );
}
