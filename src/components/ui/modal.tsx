"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * Accessible modal built on the native <dialog> element: focus is trapped and
 * restored by the browser, Escape closes it, and the backdrop is inert.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="modal-title"
      className="backdrop:bg-navy-950/50 m-auto w-[calc(100%-2rem)] max-w-md rounded-[var(--radius-card)] bg-white p-0 shadow-[var(--shadow-raised)]"
    >
      <div className="border-border flex items-start justify-between gap-4 border-b px-5 py-4">
        <h2 id="modal-title" className="font-sans text-base font-semibold">
          {title}
        </h2>
        <button type="button" onClick={onClose} className="text-muted hover:text-navy-900 -m-1 rounded p-1" aria-label="Close">
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="text-muted px-5 py-4 text-sm leading-relaxed">{children}</div>
      {footer ? <div className="border-border flex justify-end gap-2 border-t px-5 py-3">{footer}</div> : null}
    </dialog>
  );
}
