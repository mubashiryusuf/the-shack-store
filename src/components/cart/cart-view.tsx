"use client";

import Link from "next/link";
import { ArrowRight, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useCart } from "./cart-context";
import { useCartPricing } from "./use-cart-pricing";
import { CartLineRow } from "./cart-line-row";
import { OrderTotals } from "./order-totals";

export function CartView({ taxLabel }: { taxLabel: string }) {
  const { items, hydrated, setQuantity, setCustomText, remove, clear } = useCart();
  const { pricing, loading, error, linesById, refresh } = useCartPricing(items, hydrated);

  if (!hydrated) {
    return (
      <div className="grid gap-12 lg:grid-cols-12" aria-busy="true">
        <div className="flex flex-col gap-6 lg:col-span-8">
          {[0, 1].map((i) => (
            <div key={i} className="flex gap-6 border-b border-ink-700 pb-6">
              <Skeleton className="aspect-[4/5] w-28" />
              <div className="flex flex-1 flex-col gap-3">
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-4 w-1/4" />
              </div>
            </div>
          ))}
        </div>
        <Skeleton className="h-64 lg:col-span-4" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingBag className="size-8" strokeWidth={1} aria-hidden="true" />}
        title="Your bag is empty"
        description="Browse the catalogue and add a custom piece, or order directly on WhatsApp."
        action={
          <Link href="/menu" className={buttonClasses({ size: "lg" })}>
            Shop the collection
          </Link>
        }
      />
    );
  }

  const currency = pricing?.currency ?? "PKR";
  const blocked = loading || !pricing || Boolean(error) || pricing.hasIssues;
  const remainingForFree =
    pricing && pricing.freeDeliveryThreshold !== null && pricing.subtotal < pricing.freeDeliveryThreshold
      ? pricing.freeDeliveryThreshold - pricing.subtotal
      : null;
  const partial = pricing?.plans.partial;

  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
      <section aria-labelledby="bag-items-heading" className="lg:col-span-8">
        <div className="flex items-center justify-between border-b border-ink-700 pb-4">
          <h2 id="bag-items-heading" className="text-sm text-silver-400">
            {items.length} {items.length === 1 ? "item" : "items"}
          </h2>
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Remove all items from your bag?")) clear();
            }}
            className="text-sm text-silver-500 hover:text-silver-100"
          >
            Clear bag
          </button>
        </div>
        <ul className="divide-y divide-ink-700">
          {items.map((item) => (
            <CartLineRow
              key={item.lineId}
              item={item}
              priced={linesById.get(item.lineId)}
              loading={loading}
              currency={currency}
              onQuantity={(q) => setQuantity(item.lineId, q)}
              onCustomText={(t) => setCustomText(item.lineId, t)}
              onRemove={() => remove(item.lineId)}
            />
          ))}
        </ul>
        <Link href="/menu" className={buttonClasses({ variant: "link", className: "mt-6" })}>
          Continue shopping
        </Link>
      </section>

      <aside aria-labelledby="summary-heading" className="lg:col-span-4">
        <div className="rounded-3xl border border-ink-700 bg-ink-900 p-6 sm:p-8 lg:sticky lg:top-8">
          <h2 id="summary-heading" className="font-display text-3xl font-medium text-silver-50">
            Order summary
          </h2>
          <OrderTotals pricing={pricing} loading={loading} taxLabel={taxLabel} className="mt-8" />

          {remainingForFree !== null && !loading ? (
            <p className="mt-5 text-xs text-silver-400">
              Add {formatPrice(remainingForFree, currency)} more to get free delivery.
            </p>
          ) : null}

          {partial && !loading ? (
            <p className="mt-5 text-xs leading-relaxed text-silver-400">
              Or pay 50% now: {formatPrice(partial.payNow, currency)} today
              {partial.deliveryFee > 0 ? ` (incl. ${formatPrice(partial.deliveryFee, currency)} delivery)` : ""}, and{" "}
              {formatPrice(partial.balanceDue, currency)} after you see your finished piece. Same total either way; you choose at checkout.
            </p>
          ) : null}

          {error ? (
            <div role="alert" className="mt-6 border border-danger/40 p-4 text-xs text-danger">
              <p>{error}</p>
              <div className="mt-3 flex gap-4">
                <button type="button" onClick={refresh} className="underline underline-offset-4 hover:text-silver-50">
                  Try again
                </button>
                <button type="button" onClick={clear} className="underline underline-offset-4 hover:text-silver-50">
                  Clear bag
                </button>
              </div>
            </div>
          ) : null}

          {pricing?.hasIssues && !loading ? (
            <p role="alert" className="mt-6 text-xs text-danger">
              Some items need your attention before you can check out.
            </p>
          ) : null}

          <div className="mt-8">
            {blocked ? (
              <Button size="lg" fullWidth disabled>
                Proceed to checkout
              </Button>
            ) : (
              <Link href="/checkout" className={buttonClasses({ size: "lg", fullWidth: true })}>
                Proceed to checkout
                <ArrowRight className="size-4" aria-hidden="true" strokeWidth={1.5} />
              </Link>
            )}
          </div>
          <ul className="mt-6 flex flex-col gap-2 text-xs text-silver-500">
            <li className="flex items-center gap-2">
              <Truck className="size-4 shrink-0" aria-hidden="true" strokeWidth={1.3} />
              Bank transfer, EasyPaisa or JazzCash, 100% or 50% advance
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="size-4 shrink-0" aria-hidden="true" strokeWidth={1.3} />
              Digital mockup approval before we cut
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
