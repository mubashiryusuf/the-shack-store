"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Trash2, X } from "lucide-react";
import { HOMEPAGE_MIN_RATING, type ReviewDTO, type ReviewStatus } from "@/modules/reviews/review.types";
import { apiClient } from "@/services/api-client";
import { ConfirmDialog } from "./confirm-dialog";
import { useToast } from "./toast";
import { Button } from "./ui";
import { useApiErrorHandler } from "./use-api-error";

/** Approve / reject / delete for one review. */
export function ReviewActions({ review }: { review: Pick<ReviewDTO, "id" | "status" | "rating" | "name"> }) {
  const router = useRouter();
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function patch(body: { status: ReviewStatus }, done: string, key: string) {
    setBusy(key);
    try {
      await apiClient.patch<ReviewDTO>(`/admin/reviews/${review.id}`, body);
      toast.success(done);
      router.refresh();
    } catch (error) {
      handleError(error, "Could not update the review.");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy("delete");
    try {
      await apiClient.delete(`/admin/reviews/${review.id}`);
      toast.success("Review deleted.");
      setConfirmDelete(false);
      router.refresh();
    } catch (error) {
      handleError(error, "Could not delete the review.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      {review.status !== "approved" ? (
        <Button size="sm" loading={busy === "approve"} disabled={Boolean(busy)} onClick={() => patch({ status: "approved" }, review.rating >= HOMEPAGE_MIN_RATING ? "Review approved. It's now live on the product page and the homepage." : "Review approved. It's now live on the product page.", "approve")}>
          <Check className="size-3.5" aria-hidden="true" />
          Approve
        </Button>
      ) : null}
      {review.status !== "rejected" ? (
        <Button size="sm" variant="outline" loading={busy === "reject"} disabled={Boolean(busy)} onClick={() => patch({ status: "rejected" }, "Review rejected. It's hidden from the site.", "reject")}>
          <X className="size-3.5" aria-hidden="true" />
          Reject
        </Button>
      ) : null}
      <Button size="sm" variant="ghost" disabled={Boolean(busy)} onClick={() => setConfirmDelete(true)} aria-label={`Delete review by ${review.name}`}>
        <Trash2 className="size-3.5" aria-hidden="true" />
      </Button>
      <ConfirmDialog
        open={confirmDelete}
        title="Delete this review?"
        description="It is removed for good, and the customer can then review this product again from the same order. To just hide it, reject it instead."
        confirmLabel="Delete"
        destructive
        loading={busy === "delete"}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
