"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "./ui";

export interface ConfirmDialogProps {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Optional extra content (e.g. a note field). */
  children?: ReactNode;
}

/**
 * Modal confirmation built on the native <dialog> element, which provides
 * focus trapping, Escape-to-close and an inert background for free.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        if (!loading) onCancel();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-neutral-200 bg-white p-0 text-neutral-900 shadow-xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div className="p-5">
        <div className="flex items-start gap-3">
          {destructive ? (
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-red-50">
              <TriangleAlert className="size-5 text-red-700" aria-hidden="true" />
            </div>
          ) : null}
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-base font-semibold">
              {title}
            </h2>
            {description ? (
              <div id={descId} className="mt-1 text-sm text-neutral-600">
                {description}
              </div>
            ) : null}
          </div>
        </div>
        {children ? <div className="mt-4">{children}</div> : null}
      </div>
      <div className="flex justify-end gap-2 border-t border-neutral-200 bg-neutral-50 px-5 py-3">
        <Button variant="outline" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant={destructive ? "danger" : "primary"} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
