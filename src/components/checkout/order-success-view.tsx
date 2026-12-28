"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { CircleCheck, Clock, Landmark, Palette } from "lucide-react";
import type { OrderConfirmationDTO } from "@/modules/orders/order.types";
import { PAYMENT_METHOD_LABELS, PAYMENT_PLAN_LABELS } from "@/modules/orders/order.types";
import { orderWhatsAppMessage } from "@/modules/orders/order.messages";
import { useStoreInfo } from "@/components/business/store-info-provider";
import { whatsappLink } from "@/content/business";
import { formatDateTime, formatPrice } from "@/lib/utils";
import { buttonClasses } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { WhatsAppIcon } from "@/components/business/whatsapp-icon";
import { btn } from "@/components/shack/button";
import { OrderItems } from "@/components/orders/order-items";
import { LAST_ORDER_KEY } from "./constants";

const noopSubscribe = () => () => {};

function readLastOrder(): string | null {
  try {
    return window.sessionStorage.getItem(LAST_ORDER_KEY);
  } catch {
    return null;
  }
}

function parseOrder(raw: string | null): OrderConfirmationDTO | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as OrderConfirmationDTO;
    return o && typeof o.orderNumber === "string" && Array.isArray(o.items) && typeof o.advanceAmount === "number" ? o : null;
  } catch {
    return null;
  }
}

/** `emailEnabled`: whether the server can send email, so we only promise a copy when one is sent. */
export function OrderSuccessView({ orderNumber, emailEnabled }: { orderNumber: string | null; emailEnabled: boolean }) {
  const info = useStoreInfo();
  // undefined on the server / first hydration render; string|null once sessionStorage is read.
  const raw = useSyncExternalStore<string | null | undefined>(noopSubscribe, readLastOrder, () => undefined);
  const stored = useMemo(() => (raw === undefined ? null : parseOrder(raw)), [raw]);
  const order = stored && (!orderNumber || stored.orderNumber === orderNumber) ? stored : null;
  const displayNumber = order?.orderNumber ?? orderNumber;
  const confirmHref = order
    ? whatsappLink(info, orderWhatsAppMessage(order))
    : whatsappLink(info, `Hi The Shack, I have placed an order on your website${displayNumber ? ` (Order ID: ${displayNumber})` : ""} and uploaded my payment receipt.`);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-col items-center text-center">
        <CircleCheck className="size-10 text-gold-300" aria-hidden="true" strokeWidth={1} />
        <p className="mt-6 text-sm font-medium text-gold-300">Order received</p>
        <h1 className="mt-4 font-display text-5xl font-medium leading-none text-silver-50 sm:text-6xl">
          Thank you{order?.customerName ? `, ${order.customerName.split(" ")[0]}` : ""}.
        </h1>

        {displayNumber ? (
          <div className="mt-10 border border-silver-300/50 px-8 py-5">
            <p className="text-sm text-silver-500">Order ID</p>
            <p className="mt-2 select-all font-display text-3xl tracking-[0.08em] text-silver-50">{displayNumber}</p>
          </div>
        ) : null}

        <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-gold-400/60 bg-blush px-4 py-2 text-sm font-semibold text-silver-50">
          <Clock className="size-4 text-gold-300" aria-hidden="true" strokeWidth={1.8} />
          Status: Pending Payment Verification
        </p>
        <p className="mt-6 max-w-lg text-base leading-relaxed text-silver-300">
          We are verifying your payment receipt. You will receive your digital mockup on WhatsApp within a few hours.
        </p>

        <a
          href={confirmHref}
          target="_blank"
          rel="noopener noreferrer"
          data-wa="order-success"
          className={btn("whatsapp", "mt-8 h-14 w-full max-w-md px-5 text-base")}
        >
          <WhatsAppIcon className="size-5 shrink-0" />
          Send Order Confirmation on WhatsApp
          <span className="sr-only"> (opens WhatsApp in a new tab)</span>
        </a>
        <p className="mt-3 text-xs text-silver-500">
          {order?.email && emailEnabled
            ? `A copy of your order is on its way to ${order.email}.`
            : "Keep your Order ID to follow your order."}
        </p>
      </div>

      {raw === undefined ? (
        <Skeleton className="mt-14 h-64 w-full" />
      ) : order ? (
        <section aria-labelledby="order-details-heading" className="mt-14 border border-ink-600 bg-ink-900 p-6 sm:p-10">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
            <h2 id="order-details-heading" className="font-display text-3xl font-medium text-silver-50">
              Order summary
            </h2>
            <p className="text-xs text-silver-400">
              Placed <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
            </p>
          </div>

          <div className="mt-6">
            <OrderItems order={order} />
          </div>

          <div className="mt-8 grid gap-6 border-t border-ink-700 pt-6 text-sm sm:grid-cols-2">
            <div>
              <p className="text-sm text-silver-500">Payment</p>
              <p className="mt-2 flex items-center gap-2 text-silver-200">
                <Landmark className="size-4" aria-hidden="true" strokeWidth={1.3} />
                {PAYMENT_PLAN_LABELS[order.paymentPlan]} via {PAYMENT_METHOD_LABELS[order.paymentMethod]}
              </p>
              <dl className="mt-3 flex flex-col gap-1.5">
                <div className="flex justify-between gap-4">
                  <dt className="text-silver-400">Advance sent</dt>
                  <dd className="font-semibold tabular-nums text-silver-50">{formatPrice(order.advanceAmount, order.currency)}</dd>
                </div>
                {order.balanceDue > 0 ? (
                  <div className="flex justify-between gap-4">
                    <dt className="text-silver-400">Due before dispatch</dt>
                    <dd className="tabular-nums text-silver-200">{formatPrice(order.balanceDue, order.currency)}</dd>
                  </div>
                ) : null}
              </dl>
            </div>
            <div>
              <p className="text-sm text-silver-500">Delivering to</p>
              <p className="mt-2 text-silver-200">{order.customerName}</p>
              <p className="text-silver-400">{order.city}</p>
              <p className="text-silver-400">{order.phone}</p>
            </div>
          </div>
        </section>
      ) : (
        <section className="mt-14 border border-ink-600 bg-ink-900 p-6 text-center sm:p-10">
          <p className="text-sm leading-relaxed text-silver-400">
            {displayNumber
              ? "Your order details are not available on this device, but your order has been received."
              : "We could not find recent order details in this browser. If you have just placed an order, please keep the Order ID shown at checkout."}
          </p>
        </section>
      )}

      <section aria-labelledby="next-steps-heading" className="mt-10 rounded-2xl border border-ink-700 p-6 sm:p-8">
        <h2 id="next-steps-heading" className="flex items-center gap-2 font-display text-2xl font-medium text-silver-50">
          <Palette className="size-5 text-gold-300" aria-hidden="true" strokeWidth={1.6} />
          What happens next
        </h2>
        <ol className="mt-5 flex flex-col gap-3 text-sm leading-relaxed text-silver-300">
          {[
            "We verify your payment receipt (usually within a few hours).",
            "We send your free digital mockup on WhatsApp for approval.",
            "After you approve, we prepare and pack your order.",
            ...(order && order.balanceDue > 0
              ? [`We send a photo / video of your finished piece; you pay the remaining ${formatPrice(order.balanceDue, order.currency)}.`]
              : []),
            "We dispatch it: delivery in 3–4 working days anywhere in Pakistan.",
          ].map((step, i) => (
            <li key={step} className="flex items-start gap-3">
              <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-gold-400/50 font-mono text-xs text-gold-200">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
        <p className="mt-5 text-xs text-silver-500">
          Follow your order any time on the{" "}
          <Link
            href={displayNumber ? `/track-order?order=${encodeURIComponent(displayNumber)}` : "/track-order"}
            className="text-silver-300 underline underline-offset-4 hover:text-white"
          >
            Track order
          </Link>{" "}
          page.
        </p>
      </section>

      <div className="mt-12 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link href="/menu" className={buttonClasses({ size: "lg" })}>
          Continue shopping
        </Link>
        <Link href="/" className={buttonClasses({ variant: "outline", size: "lg" })}>
          Return home
        </Link>
      </div>
    </div>
  );
}
