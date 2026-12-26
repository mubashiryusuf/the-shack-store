"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArchiveRestore, Eye, EyeOff, Pencil, Star, Trash2 } from "lucide-react";
import type { ProductDTO } from "@/modules/products/product.types";
import { apiClient } from "@/services/api-client";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";
import { useToast } from "./toast";
import { useApiErrorHandler } from "./use-api-error";
import { buttonClass } from "./ui";

type RowProduct = Pick<ProductDTO, "id" | "name" | "isActive" | "isFeatured" | "isArchived">;

const iconBtn =
  "inline-flex size-8 items-center justify-center rounded-md text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 disabled:cursor-not-allowed disabled:opacity-40";

export function ProductRowActions({ product }: { product: RowProduct }) {
  const router = useRouter();
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const [busy, setBusy] = useState<null | "publish" | "feature" | "delete" | "restore">(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function patchStatus(kind: "publish" | "feature" | "restore", body: Partial<Pick<ProductDTO, "isActive" | "isFeatured" | "isArchived">>, success: string) {
    setBusy(kind);
    try {
      await apiClient.patch<ProductDTO>(`/admin/products/${product.id}/status`, body);
      toast.success(success);
      router.refresh();
    } catch (error) {
      handleError(error, "Could not update the product.");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy("delete");
    try {
      const { data } = await apiClient.delete<{ deleted: boolean; archived: boolean }>(`/admin/products/${product.id}`);
      if (data.deleted) toast.success(`"${product.name}" was permanently deleted.`);
      else if (data.archived) toast.info(`"${product.name}" has existing orders, so it was archived and unpublished instead of deleted.`);
      else toast.success("Menu item removed.");
      setConfirmOpen(false);
      router.refresh();
    } catch (error) {
      handleError(error, "Could not delete the product.");
    } finally {
      setBusy(null);
    }
  }

  if (product.isArchived) {
    return (
      <div className="flex items-center justify-end gap-1">
        <Link href={`/admin/products/${product.id}/edit`} className={iconBtn} aria-label={`Edit ${product.name}`} title="Edit">
          <Pencil className="size-4" aria-hidden="true" />
        </Link>
        <button
          type="button"
          className={buttonClass("outline", "sm")}
          disabled={busy !== null}
          onClick={() => patchStatus("restore", { isArchived: false }, `"${product.name}" restored (unpublished). Publish it when ready.`)}
        >
          <ArchiveRestore className="size-3.5" aria-hidden="true" />
          {busy === "restore" ? "Restoring…" : "Restore"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        className={iconBtn}
        disabled={busy !== null}
        aria-label={product.isActive ? `Unpublish ${product.name}` : `Publish ${product.name}`}
        title={product.isActive ? "Unpublish" : "Publish"}
        onClick={() =>
          patchStatus(
            "publish",
            { isActive: !product.isActive },
            product.isActive ? `"${product.name}" unpublished.` : `"${product.name}" published.`,
          )
        }
      >
        {product.isActive ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
      </button>
      <button
        type="button"
        className={iconBtn}
        disabled={busy !== null}
        aria-pressed={product.isFeatured}
        aria-label={product.isFeatured ? `Remove ${product.name} from featured` : `Feature ${product.name}`}
        title={product.isFeatured ? "Unfeature" : "Feature"}
        onClick={() =>
          patchStatus(
            "feature",
            { isFeatured: !product.isFeatured },
            product.isFeatured ? `"${product.name}" removed from featured.` : `"${product.name}" is now featured.`,
          )
        }
      >
        <Star className={cn("size-4", product.isFeatured && "fill-amber-400 text-amber-500")} aria-hidden="true" />
      </button>
      <Link href={`/admin/products/${product.id}/edit`} className={iconBtn} aria-label={`Edit ${product.name}`} title="Edit">
        <Pencil className="size-4" aria-hidden="true" />
      </Link>
      <button
        type="button"
        className={cn(iconBtn, "hover:bg-red-50 hover:text-red-700")}
        disabled={busy !== null}
        aria-label={`Delete ${product.name}`}
        title="Delete"
        onClick={() => setConfirmOpen(true)}
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>

      <ConfirmDialog
        open={confirmOpen}
        destructive
        title={`Delete "${product.name}"?`}
        description="Dishes that were never ordered online are deleted permanently. Ones with orders are archived and unpublished instead, so order history stays intact."
        confirmLabel="Delete"
        loading={busy === "delete"}
        onConfirm={remove}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
