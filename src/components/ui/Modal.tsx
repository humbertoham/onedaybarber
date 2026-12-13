"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { FiX } from "react-icons/fi";
import { cn } from "@/lib/utils";

type ModalProps = {
  open: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  className?: string;
  footer?: ReactNode;
  closeDisabled?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
};

export default function Modal({
  open, title, description, children, onClose, className, footer, closeDisabled = false, initialFocusRef,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const previous = document.activeElement;
    dialog.showModal();
    initialFocusRef?.current?.focus();
    return () => {
      dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [initialFocusRef, open]);

  return (
    <dialog ref={ref} aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}
      className={cn("admin-dialog m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-xl overflow-hidden border border-border bg-white text-foreground", className)}
      onCancel={(event) => {
        event.preventDefault();
        if (!closeDisabled) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !closeDisabled) onClose();
      }}>
      <div className="flex max-h-[calc(100dvh-1rem)] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="break-words text-xl font-bold">{title}</h2>
            {description && <p id={descriptionId} className="mt-1 text-sm text-muted">{description}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={closeDisabled}
            className="grid size-11 shrink-0 place-items-center text-xl hover:bg-cream disabled:opacity-50" aria-label="Cerrar">
            <FiX aria-hidden="true" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:px-6">{children}</div>
        {footer && <footer className="shrink-0 border-t border-border bg-cream px-4 py-3 sm:px-6">{footer}</footer>}
      </div>
    </dialog>
  );
}
