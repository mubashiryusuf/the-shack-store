"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { ApiClientError, apiClient } from "@/services/api-client";
import { ConfirmDialog } from "./confirm-dialog";
import { useToast } from "./toast";
import { useApiErrorHandler } from "./use-api-error";

export function CategoryDeleteButton({ id, name, productCount }: { id: string; name: string; productCount?: number }) {
  const router = useRouter();
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    try {
      await apiClient.delete<unknown>(`/admin/categories/${id}`);
      toast.success(`"${name}" deleted.`);
      setOpen(false);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiClientError && error.code === "CONFLICT") {
        setConflict(error.message || "This section still has menu items. Move or delete them first.");
      } else {
        handleError(error, "Could not delete the section.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setConflict(null);
          setOpen(true);
        }}
        className="inline-flex size-8 items-center justify-center rounded-md text-neutral-600 hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
        aria-label={`Delete ${name}`}
        title="Delete"
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>
      <ConfirmDialog
        open={open}
        destructive
        title={`Delete "${name}"?`}
        description={
          productCount && productCount > 0
            ? `This section has ${productCount} menu item${productCount === 1 ? "" : "s"}. Sections that still have items (including archived ones) cannot be deleted.`
            : "This cannot be undone."
        }
        confirmLabel="Delete"
        loading={busy}
        onConfirm={remove}
        onCancel={() => setOpen(false)}
      >
        {conflict ? (
          <p role="alert" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {conflict} You can deactivate the category instead to hide it from the store.
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
