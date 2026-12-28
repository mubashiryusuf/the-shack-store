"use client";

import type { ReactNode } from "react";
import { ConfirmDialog, type ConfirmDialogProps } from "./confirm-dialog";

/** A small form in a dialog. Enter saves, like the button. */
export function FormDialog({ children, onSubmit, ...rest }: Omit<ConfirmDialogProps, "onConfirm" | "children"> & { onSubmit: () => void; children: ReactNode }) {
  return (
    <ConfirmDialog {...rest} onConfirm={onSubmit}>
      <form
        noValidate
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!rest.loading) onSubmit();
        }}
      >
        {children}
        <button type="submit" className="hidden" />
      </form>
    </ConfirmDialog>
  );
}

/** A typed amount as a number, or undefined when it is empty, so the server can say what is missing. */
export function typed(value: string): number | undefined {
  const n = Number(value.replace(/,/g, "").trim());
  return value.trim() === "" || Number.isNaN(n) ? undefined : n;
}
