import { FileText, PenLine } from "lucide-react";
import type { OrderTrackingDTO } from "@/modules/orders/order.types";
import { formatPrice } from "@/lib/utils";
import { ProductImage } from "@/components/products/product-image";

/** Items and totals of a placed order (customer-facing). Hook-free for Server and Client Components. */
export function OrderItems({ order }: { order: Pick<OrderTrackingDTO, "items" | "subtotal" | "deliveryFee" | "tax" | "total" | "currency"> }) {
  return (
    <>
      <ul className="divide-y divide-ink-700 border-y border-ink-700">
        {order.items.map((item, i) => (
          <li key={`${item.productId}-${item.sku}-${i}`} className="flex gap-4 py-4">
            <div className="relative aspect-[4/5] w-14 shrink-0 overflow-hidden border border-ink-700">
              <ProductImage src={item.image} alt={item.name} name={item.name} sizes="56px" compact />
            </div>
            <div className="flex min-w-0 flex-1 items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-display text-lg leading-snug text-silver-50">{item.name}</p>
                {item.variantName ? <p className="text-sm text-silver-500">{item.variantName}</p> : null}
                <p className="mt-1 text-xs tabular-nums text-silver-400">
                  Qty {item.quantity} × {formatPrice(item.unitPrice, order.currency)}
                </p>
                {item.customText ? (
                  <p className="mt-1.5 flex items-start gap-1.5 text-xs text-silver-300">
                    <PenLine className="mt-0.5 size-3.5 shrink-0 text-gold-300" aria-hidden="true" strokeWidth={1.7} />
                    <span className="whitespace-pre-line break-words">
                      <span className="sr-only">Custom text: </span>
                      {item.customText}
                    </span>
                  </p>
                ) : null}
                {item.designFile ? (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-silver-400">
                    <FileText className="size-3.5 shrink-0 text-gold-300" aria-hidden="true" strokeWidth={1.7} />
                    <span className="truncate">
                      <span className="sr-only">Design file: </span>
                      {item.designFile.name}
                    </span>
                  </p>
                ) : null}
              </div>
              <p className="shrink-0 text-sm tabular-nums text-silver-100">{formatPrice(item.lineTotal, order.currency)}</p>
            </div>
          </li>
        ))}
      </ul>

      <dl className="mt-6 flex flex-col gap-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-silver-400">Subtotal</dt>
          <dd className="tabular-nums text-silver-100">{formatPrice(order.subtotal, order.currency)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-silver-400">Delivery</dt>
          <dd className="tabular-nums text-silver-100">{order.deliveryFee === 0 ? "Free" : formatPrice(order.deliveryFee, order.currency)}</dd>
        </div>
        {order.tax > 0 ? (
          <div className="flex justify-between">
            <dt className="text-silver-400">Tax</dt>
            <dd className="tabular-nums text-silver-100">{formatPrice(order.tax, order.currency)}</dd>
          </div>
        ) : null}
        <div className="mt-2 flex justify-between border-t border-ink-600 pt-5">
          <dt className="text-sm font-medium text-silver-200">Total</dt>
          <dd className="text-lg font-medium tabular-nums text-silver-50">{formatPrice(order.total, order.currency)}</dd>
        </div>
      </dl>
    </>
  );
}
