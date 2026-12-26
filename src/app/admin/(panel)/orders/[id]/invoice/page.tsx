import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getOrderById } from "@/modules/orders/order.service";
import { getSettings } from "@/modules/settings/settings.service";
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/modules/orders/order.types";
import { formatDateTime, formatPrice } from "@/lib/utils";
import { buttonClass } from "@/components/admin/ui";
import { PrintButton } from "@/components/admin/print-button";
import { loadOr404 } from "@/components/admin/load-or-404";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Invoice" };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [order, settings] = await Promise.all([loadOr404(() => getOrderById(id)), getSettings()]);

  return (
    <>
      {/* Print setup: A4 margins, plain white page. Admin chrome is hidden via print: utilities. */}
      <style>{`@page { size: A4; margin: 14mm; } @media print { html, body { background: #fff !important; } }`}</style>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/admin/orders/${order.id}`} className={buttonClass("ghost", "sm", "-ml-3")}>
          <ChevronLeft className="size-4" aria-hidden="true" />
          Back to order
        </Link>
        <PrintButton label="Print invoice" />
      </div>

      <article className="mx-auto max-w-3xl rounded-lg border border-neutral-200 bg-white p-8 text-neutral-900 shadow-sm sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-neutral-300 pb-6">
          <div>
            {settings.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={settings.logoUrl} alt={settings.storeName} className="mb-2 h-10 w-auto object-contain" />
            ) : (
              <p className="text-2xl font-semibold tracking-[0.25em]">{settings.storeName.toUpperCase()}</p>
            )}
            {settings.tagline ? <p className="text-sm text-neutral-500">{settings.tagline}</p> : null}
            <div className="mt-3 space-y-0.5 text-sm text-neutral-700">
              {settings.storeAddress ? <p className="whitespace-pre-line">{settings.storeAddress}</p> : null}
              {settings.contactPhone ? <p>Phone: {settings.contactPhone}</p> : null}
              {settings.whatsappNumber && settings.whatsappNumber !== settings.contactPhone ? <p>WhatsApp: {settings.whatsappNumber}</p> : null}
              {settings.contactEmail ? <p>Email: {settings.contactEmail}</p> : null}
            </div>
          </div>
          <div className="text-right">
            <h1 className="text-xl font-semibold tracking-wide uppercase">Invoice</h1>
            <dl className="mt-2 space-y-0.5 text-sm">
              <div>
                <dt className="inline text-neutral-500">Order no. </dt>
                <dd className="inline font-mono font-medium">{order.orderNumber}</dd>
              </div>
              <div>
                <dt className="inline text-neutral-500">Date: </dt>
                <dd className="inline">{formatDateTime(order.createdAt)}</dd>
              </div>
              <div>
                <dt className="inline text-neutral-500">Payment: </dt>
                <dd className="inline">
                  {PAYMENT_METHOD_LABELS[order.paymentMethod]} ({PAYMENT_STATUS_LABELS[order.paymentStatus]})
                </dd>
              </div>
              <div>
                <dt className="inline text-neutral-500">Status: </dt>
                <dd className="inline">{ORDER_STATUS_LABELS[order.orderStatus]}</dd>
              </div>
            </dl>
          </div>
        </header>

        <section className="grid gap-6 border-b border-neutral-300 py-6 sm:grid-cols-2 print:grid-cols-2" aria-label="Customer details">
          <div>
            <h2 className="text-xs font-semibold tracking-wider text-neutral-500 uppercase">Bill to</h2>
            <p className="mt-2 font-medium">{order.customerName}</p>
            <p className="text-sm text-neutral-700">{order.phone}</p>
            {order.email ? <p className="text-sm text-neutral-700">{order.email}</p> : null}
          </div>
          <div>
            <h2 className="text-xs font-semibold tracking-wider text-neutral-500 uppercase">Deliver to</h2>
            <p className="mt-2 text-sm whitespace-pre-line text-neutral-800">{order.shippingAddress}</p>
            {order.landmark ? <p className="text-sm text-neutral-700">Near {order.landmark}</p> : null}
            <p className="text-sm text-neutral-700">
              {[order.city, order.province, order.postalCode].filter(Boolean).join(", ")}
            </p>
          </div>
        </section>

        <table className="mt-6 w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-300 text-left text-xs tracking-wider text-neutral-500 uppercase">
              <th scope="col" className="py-2 pr-3 font-semibold">Item</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Unit price</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Qty</th>
              <th scope="col" className="py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {order.items.map((item, i) => (
              <tr key={`${item.sku}-${i}`} className="break-inside-avoid">
                <td className="py-2.5 pr-3">
                  <p className="font-medium">{item.name}</p>
                  {item.variantName ? <p className="text-xs text-neutral-500">{item.variantName}</p> : null}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums">{formatPrice(item.unitPrice, order.currency)}</td>
                <td className="py-2.5 pr-3 text-right tabular-nums">{item.quantity}</td>
                <td className="py-2.5 text-right tabular-nums">{formatPrice(item.lineTotal, order.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-6 flex justify-end border-t border-neutral-300 pt-4">
          <dl className="w-full max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-neutral-600">Subtotal</dt>
              <dd className="tabular-nums">{formatPrice(order.subtotal, order.currency)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-600">Delivery</dt>
              <dd className="tabular-nums">{order.deliveryFee === 0 ? "Free" : formatPrice(order.deliveryFee, order.currency)}</dd>
            </div>
            {order.tax > 0 ? (
              <div className="flex justify-between">
                <dt className="text-neutral-600">{settings.taxLabel || "Tax"}</dt>
                <dd className="tabular-nums">{formatPrice(order.tax, order.currency)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-neutral-900 pt-2 text-base font-semibold">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatPrice(order.total, order.currency)}</dd>
            </div>
            {order.paymentMethod === "cod" && order.paymentStatus !== "paid" ? (
              <div className="flex justify-between pt-1 text-sm font-medium">
                <dt>Amount due on delivery</dt>
                <dd className="tabular-nums">{formatPrice(order.total, order.currency)}</dd>
              </div>
            ) : null}
            {order.paymentMethod !== "cod" ? (
              <>
                <div className="flex justify-between pt-1 text-sm">
                  <dt className="text-neutral-600">Advance paid</dt>
                  <dd className="tabular-nums">{formatPrice(order.advanceAmount, order.currency)}</dd>
                </div>
                {order.balanceDue > 0 ? (
                  <div className="flex justify-between text-sm font-medium">
                    <dt>{order.paymentStatus === "paid" ? "Balance (received)" : "Balance due before dispatch"}</dt>
                    <dd className="tabular-nums">{formatPrice(order.balanceDue, order.currency)}</dd>
                  </div>
                ) : null}
              </>
            ) : null}
          </dl>
        </div>

        {order.customerNote ? (
          <section className="mt-6 border-t border-neutral-200 pt-4 text-sm">
            <h2 className="text-xs font-semibold tracking-wider text-neutral-500 uppercase">Customer note</h2>
            <p className="mt-1 whitespace-pre-line text-neutral-800">{order.customerNote}</p>
          </section>
        ) : null}

        <footer className="mt-10 border-t border-neutral-200 pt-4 text-center text-xs text-neutral-500">
          Thank you for shopping with {settings.storeName}.
        </footer>
      </article>
    </>
  );
}
