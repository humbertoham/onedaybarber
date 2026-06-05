"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FiAlertTriangle } from "react-icons/fi";
import Modal from "@/components/ui/Modal";
import { cn } from "@/lib/utils";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  pendingLabel?: string;
  destructive?: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
};

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancelar",
  pendingLabel = "Procesando...",
  destructive = true,
  onClose,
  onConfirm,
}: ConfirmDialogProps) {
  const [pending, setPending] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const confirmRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) {
      setPending(false);
      setLocalError(null);
    }
  }, [open]);

  async function handleConfirm() {
    if (pending) return;
    setPending(true);
    setLocalError(null);
    try {
      await onConfirm();
      onClose();
    } catch (error) {
      setLocalError(
        error instanceof Error ? error.message : "No se pudo completar la acción."
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      closeDisabled={pending}
      initialFocusRef={confirmRef}
      className="sm:max-w-md"
      footer={
        <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <button
            type="button"
            className="btn-outline rounded-xl px-4"
            onClick={onClose}
            disabled={pending}
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={handleConfirm}
            disabled={pending}
            aria-busy={pending}
            className={cn(
              "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-60",
              destructive
                ? "border border-red-700 bg-red-700 text-white hover:bg-red-800 focus-visible:outline-red-700"
                : "bg-brand text-black hover:bg-brand-light focus-visible:outline-brand"
            )}
          >
            {pending ? pendingLabel : confirmLabel}
          </button>
        </div>
      }
    >
      <div className="grid gap-4">
        <div
          className={cn(
            "flex gap-3 rounded-2xl border p-4 text-sm leading-6",
            destructive
              ? "border-red-200 bg-red-50 text-red-900"
              : "border-stone-200 bg-cream/50 text-neutral-700"
          )}
        >
          <FiAlertTriangle
            aria-hidden
            className={cn("mt-1 shrink-0", destructive ? "text-red-700" : "text-brand-dark")}
          />
          <div>{description}</div>
        </div>
        {localError && (
          <p role="alert" className="text-sm font-bold text-red-700">
            {localError}
          </p>
        )}
      </div>
    </Modal>
  );
}

export default ConfirmDialog;
