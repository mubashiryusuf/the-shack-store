import type { Metadata } from "next";
import Link from "next/link";
import { Star } from "lucide-react";
import { listAdminReviews } from "@/modules/reviews/review.service";
import { HOMEPAGE_MIN_RATING, REVIEW_STATUSES, REVIEW_STATUS_LABELS, type ReviewStatus } from "@/modules/reviews/review.types";
import { cn, formatDateTime } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader, TableWrap, Td, Th } from "@/components/admin/ui";
import { Pagination, normalizeSearchParams } from "@/components/admin/pagination";
import { ReviewActions } from "@/components/admin/review-actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Reviews" };

const EMPTY: Record<ReviewStatus, string> = {
  pending: "Nothing waiting. New reviews from customers will appear here for you to approve.",
  approved: "No approved reviews yet.",
  rejected: "No rejected reviews.",
};

function RatingStars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cn("size-4", n <= rating ? "fill-amber-400 text-amber-500" : "text-neutral-300")} aria-hidden="true" />
      ))}
    </span>
  );
}

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = normalizeSearchParams(await searchParams);
  const status = (REVIEW_STATUSES as readonly string[]).includes(params.status ?? "") ? (params.status as ReviewStatus) : "pending";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const result = await listAdminReviews({ status, page });

  return (
    <>
      <PageHeader
        title="Reviews"
        description="Customers review their order with the order number and phone they used at checkout. Nothing shows on the site until you approve it. Approved 4★ and 5★ reviews also appear on the homepage automatically."
      />

      <nav aria-label="Review status" className="mb-4 flex flex-wrap gap-2">
        {REVIEW_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/admin/reviews?status=${s}`}
            aria-current={s === status ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ring-inset",
              s === status ? "bg-neutral-900 text-white ring-neutral-900" : "bg-white text-neutral-700 ring-neutral-200 hover:bg-neutral-50",
            )}
          >
            {REVIEW_STATUS_LABELS[s]}
            <span className={cn("rounded-full px-1.5 text-xs", s === status ? "bg-white/20" : "bg-neutral-100")}>{result.counts[s]}</span>
          </Link>
        ))}
      </nav>

      <Card className="overflow-hidden">
        {result.items.length === 0 ? (
          <EmptyState icon={<Star className="size-8" aria-hidden="true" />} title={`No ${REVIEW_STATUS_LABELS[status].toLowerCase()} reviews`} description={EMPTY[status]} />
        ) : (
          <TableWrap label={`${REVIEW_STATUS_LABELS[status]} reviews`}>
            <thead>
              <tr>
                <Th>Review</Th>
                <Th>Product</Th>
                <Th>Order</Th>
                <Th>Received</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 bg-white">
              {result.items.map((r) => (
                <tr key={r.id} className="align-top hover:bg-neutral-50">
                  <Td className="min-w-72 max-w-xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <RatingStars rating={r.rating} />
                      {r.status === "approved" && r.rating >= HOMEPAGE_MIN_RATING ? <Badge tone="amber">On homepage</Badge> : null}
                    </div>
                    <p className="mt-1.5 text-sm whitespace-pre-line text-neutral-800">{r.body}</p>
                    <p className="mt-1.5 text-xs text-neutral-500">
                      — {r.name}
                      {r.city ? `, ${r.city}` : ""}
                    </p>
                  </Td>
                  <Td>
                    <Link href={`/admin/products/${r.productId}/edit`} className="underline-offset-2 hover:underline">
                      {r.productName}
                    </Link>
                  </Td>
                  <Td className="whitespace-nowrap">
                    <Link href={`/admin/orders/${r.orderId}`} className="font-mono text-xs underline-offset-2 hover:underline">
                      {r.orderNumber}
                    </Link>
                  </Td>
                  <Td className="whitespace-nowrap text-neutral-600">{formatDateTime(r.createdAt)}</Td>
                  <Td>
                    <ReviewActions review={r} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
        <Pagination basePath="/admin/reviews" params={{ status }} page={result.page} totalPages={result.totalPages} total={result.total} limit={result.limit} />
      </Card>
    </>
  );
}
