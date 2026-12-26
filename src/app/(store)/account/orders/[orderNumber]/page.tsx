import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Banknote, ChevronLeft, Star } from "lucide-react";
import { isReviewableStatus } from "@/modules/reviews/review.types";
import { requireCustomerPage } from "@/lib/customer-session";
import { isAppError } from "@/lib/errors";
import { getCustomerOrder } from "@/modules/orders/order.service";
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/modules/orders/order.types";
import { formatDateTime } from "@/lib/utils";
import { Container } from "@/components/ui/container";
import { buttonClasses } from "@/components/ui/button";
import { OrderItems } from "@/components/orders/order-items";
import { OrderProgress } from "@/components/orders/order-progress";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order details",
  robots: { index: false, follow: false },
};

export default async function AccountOrderPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  const customer = await requireCustomerPage(`/account/orders/${encodeURIComponent(orderNumber)}`);
  const order = await getCustomerOrder(customer.id, orderNumber).catch((error: unknown) => {
    if (isAppError(error) && error.code === "NOT_FOUND") notFound();
    throw error;
  });

  return (
    <Container className="py-16 sm:py-20">
      <Link href="/account" className={buttonClasses({ variant: "ghost", size: "sm", className: "-ml-4" })}>
        <ChevronLeft className="size-4" aria-hidden="true" strokeWidth={1.4} />
        My orders
      </Link>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
        <h1 className="font-mono text-2xl tracking-[0.08em] text-silver-50 sm:text-3xl">{order.orderNumber}</h1>
        <p className="text-sm text-silver-500">
          Placed <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
        </p>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <div className="flex flex-col gap-10 lg:col-span-7">
          <section aria-label="Order status" className="border border-ink-600 bg-ink-900 p-6 sm:p-10">
            <OrderProgress status={order.orderStatus} timeline={order.timeline} />
          </section>
          <section aria-labelledby="items-heading" className="border border-ink-600 bg-ink-900 p-6 sm:p-10">
            <h2 id="items-heading" className="mb-6 font-display text-3xl font-medium text-silver-50">
              Items
            </h2>
            <OrderItems order={order} />
          </section>
        </div>

        <aside className="flex flex-col gap-10 lg:col-span-5">
          {isReviewableStatus(order.orderStatus) ? (
            <section aria-labelledby="review-heading" className="border border-gold-400/40 bg-ink-900 p-6 text-sm sm:p-8">
              <h2 id="review-heading" className="font-display text-xl font-medium text-silver-50">
                How did we do?
              </h2>
              <p className="mt-2 text-silver-400">Rate your order in a minute. It really helps other customers.</p>
              <Link href={`/review?order=${encodeURIComponent(order.orderNumber)}`} className={buttonClasses({ className: "mt-5" })}>
                <Star className="size-4" aria-hidden="true" strokeWidth={1.5} />
                Write a review
              </Link>
            </section>
          ) : null}
          <section aria-labelledby="delivery-heading" className="border border-ink-600 bg-ink-900 p-6 text-sm sm:p-8">
            <h2 id="delivery-heading" className="text-sm text-silver-500">
              Delivering to
            </h2>
            <p className="mt-3 text-silver-100">{order.customerName}</p>
            <p className="mt-1 whitespace-pre-line text-silver-400">{order.shippingAddress}</p>
            {order.landmark ? <p className="text-silver-400">Near {order.landmark}</p> : null}
            <p className="text-silver-400">{[order.city, order.province, order.postalCode].filter(Boolean).join(", ")}</p>
            <p className="mt-2 text-silver-400">{order.phone}</p>
          </section>
          <section aria-labelledby="payment-heading" className="border border-ink-600 bg-ink-900 p-6 text-sm sm:p-8">
            <h2 id="payment-heading" className="text-sm text-silver-500">
              Payment
            </h2>
            <p className="mt-3 flex items-center gap-2 text-silver-100">
              <Banknote className="size-4" aria-hidden="true" strokeWidth={1.3} />
              {PAYMENT_METHOD_LABELS[order.paymentMethod]}
            </p>
            <p className="mt-1 text-silver-400">Status: {PAYMENT_STATUS_LABELS[order.paymentStatus]}</p>
          </section>
          <p className="text-xs leading-relaxed text-silver-500">
            Need to change something? Contact us with your order number and we&apos;ll help.
          </p>
        </aside>
      </div>
    </Container>
  );
}
