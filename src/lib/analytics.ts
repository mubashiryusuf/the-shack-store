import type { OrderConfirmationDTO } from "@/modules/orders/order.types";

type Trackers = {
  gtag?: (...args: unknown[]) => void;
  fbq?: (...args: unknown[]) => void;
};

/**
 * Reports a placed order to Google Analytics 4 (`purchase`) and the Meta Pixel
 * (`Purchase`), when those are installed (Admin → Settings → Analytics & ads).
 * This is what lets Instagram / Facebook ads optimise for real orders. Only
 * order totals and product names are sent, never the customer's details.
 * Analytics must never break checkout, so every error is swallowed.
 */
export function trackPurchase(order: OrderConfirmationDTO): void {
  const w = window as unknown as Trackers;
  try {
    w.gtag?.("event", "purchase", {
      transaction_id: order.orderNumber,
      value: order.total,
      currency: order.currency,
      shipping: order.deliveryFee,
      tax: order.tax,
      items: order.items.map((i) => ({
        item_id: i.sku,
        item_name: i.name,
        item_variant: i.variantName ?? undefined,
        price: i.unitPrice,
        quantity: i.quantity,
      })),
    });
    w.fbq?.(
      "track",
      "Purchase",
      {
        value: order.total,
        currency: order.currency,
        content_type: "product",
        content_ids: order.items.map((i) => i.sku),
        num_items: order.items.reduce((n, i) => n + i.quantity, 0),
      },
      { eventID: order.orderNumber }, // lets Meta drop a duplicate if the same order is reported twice
    );
  } catch {
    // ignore
  }
}
