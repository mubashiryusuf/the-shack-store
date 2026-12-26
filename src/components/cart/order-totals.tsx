import { formatPrice, cn } from "@/lib/utils";
import type { PricedCart } from "@/modules/orders/order.types";
import { Skeleton } from "@/components/ui/skeleton";

/** Subtotal / delivery / tax / total rows. Tax shown only when > 0. */
export function OrderTotals({
  pricing,
  loading,
  taxLabel = "Tax",
  className,
  deliveryNote,
}: {
  pricing: Pick<PricedCart, "subtotal" | "deliveryFee" | "tax" | "total" | "currency"> | null;
  loading?: boolean;
  taxLabel?: string;
  className?: string;
  /** Small text after "Free", e.g. "with 100% advance". */
  deliveryNote?: string;
}) {
  const value = (amount: number | undefined) =>
    pricing && amount !== undefined && !loading ? (
      <span className="tabular-nums text-silver-100">{formatPrice(amount, pricing.currency)}</span>
    ) : (
      <Skeleton className="h-4 w-20" />
    );

  return (
    <dl className={cn("flex flex-col gap-3 text-sm", className)} aria-busy={loading || !pricing || undefined}>
      <div className="flex items-center justify-between gap-4">
        <dt className="text-silver-400">Subtotal</dt>
        <dd>{value(pricing?.subtotal)}</dd>
      </div>
      <div className="flex items-center justify-between gap-4">
        <dt className="text-silver-400">Delivery</dt>
        <dd>
          {pricing && !loading && pricing.deliveryFee === 0 ? (
            <span className="text-silver-100">
              Free{deliveryNote ? <span className="ml-1 text-xs text-silver-500">{deliveryNote}</span> : null}
            </span>
          ) : (
            value(pricing?.deliveryFee)
          )}
        </dd>
      </div>
      {pricing && pricing.tax > 0 ? (
        <div className="flex items-center justify-between gap-4">
          <dt className="text-silver-400">{taxLabel || "Tax"}</dt>
          <dd>{value(pricing.tax)}</dd>
        </div>
      ) : null}
      <div className="mt-2 flex items-center justify-between gap-4 border-t border-ink-600 pt-5">
        <dt className="text-sm font-medium text-silver-200">Total</dt>
        <dd className="text-lg">
          {pricing && !loading ? (
            <span className="font-medium tabular-nums text-silver-50">{formatPrice(pricing.total, pricing.currency)}</span>
          ) : (
            <Skeleton className="h-5 w-28" />
          )}
        </dd>
      </div>
    </dl>
  );
}
