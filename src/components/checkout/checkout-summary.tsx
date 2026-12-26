"use client";

import Link from "next/link";
import type { PlanQuote, PricedCart, PricedCartLine } from "@/modules/orders/order.types";
import { formatPrice } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductImage } from "@/components/products/product-image";
import { OrderTotals } from "@/components/cart/order-totals";
import { LinePersonalisation } from "@/components/cart/cart-line-row";
import type { CartItem } from "@/components/cart/cart-store";

interface CheckoutSummaryProps {
  items: CartItem[];
  pricing: PricedCart | null;
  linesById: Map<string, PricedCartLine>;
  /** Charges for the payment plan currently selected. */
  quote: PlanQuote | null;
  loading: boolean;
  taxLabel: string;
  onQuantity: (lineId: string, quantity: number) => void;
  onRemove: (lineId: string) => void;
  /** Id of the "Your order" heading (the summary is rendered twice: mobile and desktop). */
  headingId?: string;
  /** Hide the heading row (when a collapsible toggle already labels the summary). */
  hideHeading?: boolean;
}

export function CheckoutSummary({
  items,
  pricing,
  linesById,
  quote,
  loading,
  taxLabel,
  onQuantity,
  onRemove,
  headingId = "checkout-summary-heading",
  hideHeading = false,
}: CheckoutSummaryProps) {
  const currency = pricing?.currency ?? "PKR";
  return (
    <div className={hideHeading ? "" : "rounded-2xl border border-ink-600 bg-ink-900 p-6 sm:p-7"}>
      {hideHeading ? null : (
        <div className="flex items-baseline justify-between gap-4">
          <h2 id={headingId} className="font-display text-2xl font-medium text-silver-50">
            Your order
          </h2>
          <Link href="/cart" className="text-sm text-silver-400 underline underline-offset-4 hover:text-silver-100">
            Edit bag
          </Link>
        </div>
      )}

      <ul className="mt-5 divide-y divide-ink-700 border-y border-ink-700">
        {items.map((item) => {
          const line = linesById.get(item.lineId);
          const fresh = line && !loading && line.quantity === item.quantity;
          const name = line?.name || item.name;
          const options = line?.variantName || item.optionsLabel;
          return (
            <li key={item.lineId} className="flex gap-4 py-4">
              <div className="relative aspect-[4/5] w-14 shrink-0 overflow-hidden border border-ink-700">
                <ProductImage src={line?.image || item.image} alt={name} name={name} sizes="56px" compact />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-display text-lg leading-snug text-silver-50">{name}</p>
                  <p className="shrink-0 text-sm tabular-nums text-silver-100">{fresh && !line.issue ? formatPrice(line.lineTotal, currency) : null}</p>
                </div>
                {options ? <p className="text-sm text-silver-500">{options}</p> : null}
                <div className="text-xs tabular-nums text-silver-400">
                  {fresh ? `Qty ${item.quantity} × ${formatPrice(line.unitPrice, currency)}` : loading ? <Skeleton className="h-3 w-24" /> : `Qty ${item.quantity}`}
                </div>
                <LinePersonalisation item={item} compact />
                {fresh && line.issue ? (
                  <div role="alert" className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-danger">
                    <span>
                      {line.issue === "unavailable"
                        ? "No longer available."
                        : line.availableStock > 0
                          ? `Only ${line.availableStock} available.`
                          : "Out of stock."}
                    </span>
                    {line.issue === "insufficient_stock" && line.availableStock > 0 && line.availableStock < item.quantity ? (
                      <button type="button" className="underline underline-offset-4 hover:text-silver-50" onClick={() => onQuantity(item.lineId, line.availableStock)}>
                        Update to {line.availableStock}
                      </button>
                    ) : (
                      <button type="button" className="underline underline-offset-4 hover:text-silver-50" onClick={() => onRemove(item.lineId)}>
                        Remove
                      </button>
                    )}
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <OrderTotals
        pricing={pricing && quote ? { subtotal: pricing.subtotal, currency: pricing.currency, ...quote } : null}
        loading={loading}
        taxLabel={taxLabel}
        className="mt-6"
      />
      {pricing && quote && !loading ? (
        <dl className="mt-4 flex flex-col gap-2 rounded-xl border border-gold-400/50 bg-blush p-4 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="font-semibold text-silver-50">Pay now (advance)</dt>
            <dd className="font-semibold tabular-nums text-gold-300">{formatPrice(quote.payNow, currency)}</dd>
          </div>
          {quote.balanceDue > 0 ? (
            <div className="flex items-center justify-between gap-4">
              <dt className="text-silver-400">Pay before dispatch</dt>
              <dd className="tabular-nums text-silver-200">{formatPrice(quote.balanceDue, currency)}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
    </div>
  );
}
