import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, Download, ImageOff, Printer } from "lucide-react";
import { getOrderById } from "@/modules/orders/order.service";
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_PLAN_LABELS } from "@/modules/orders/order.types";
import { formatDateTime, formatPrice } from "@/lib/utils";
import { Card, CardBody, CardHeader, PageHeader, TableWrap, Td, Th, buttonClass } from "@/components/admin/ui";
import { OrderStatusBadge, PaymentStatusBadge, statusDotClass } from "@/components/admin/status-badge";
import { AdminNoteEditor, OrderStatusControl, PaymentStatusControl } from "@/components/admin/order-actions";
import { loadOr404 } from "@/components/admin/load-or-404";
import { isReviewableStatus } from "@/modules/reviews/review.types";
import { canRemindBalance } from "@/modules/orders/order.status-emails";
import { BalanceReminderButton } from "@/components/admin/balance-reminder-button";
import { siteUrl } from "@/lib/env";
import { BUSINESS } from "@/content/business";

/** wa.me link to the customer with a ready-made review request. Phones are stored as 03XXXXXXXXX. */
function reviewRequestLink(order: { phone: string; customerName: string; orderNumber: string }): string {
  const digits = order.phone.replace(/\D/g, "").replace(/^0/, "92");
  const firstName = order.customerName.split(/\s+/)[0] ?? "";
  const message = [
    `Assalam o Alaikum ${firstName}! Thank you for ordering from ${BUSINESS.name}.`,
    "We hope you love it. Could you leave a quick review? It takes about a minute:",
    `${siteUrl()}/review?order=${order.orderNumber}`,
  ].join("\n");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Order details" };

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-0.5 py-2 text-sm sm:grid-cols-3 sm:gap-3">
      <dt className="text-neutral-500">{label}</dt>
      <dd className="break-words text-neutral-900 sm:col-span-2">{children}</dd>
    </div>
  );
}

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await loadOr404(() => getOrderById(id));
  const actionOrder = {
    id: order.id,
    orderNumber: order.orderNumber,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    adminNote: order.adminNote,
    paymentPlan: order.paymentPlan,
    paymentMethod: order.paymentMethod,
    advanceAmount: order.advanceAmount,
    balanceDue: order.balanceDue,
    total: order.total,
    currency: order.currency,
    paymentReceipt: order.paymentReceipt,
    transactionRef: order.transactionRef,
  };
  const history = [...order.statusHistory].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return (
    <>
      <Link href="/admin/orders" className={buttonClass("ghost", "sm", "-ml-3 mb-2")}>
        <ChevronLeft className="size-4" aria-hidden="true" />
        Orders
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{order.orderNumber}</span>
            <OrderStatusBadge status={order.orderStatus} />
            <PaymentStatusBadge status={order.paymentStatus} />
          </span>
        }
        description={`Placed ${formatDateTime(order.createdAt)} · ${PAYMENT_METHOD_LABELS[order.paymentMethod]}${order.paymentMethod === "cod" ? "" : ` · ${PAYMENT_PLAN_LABELS[order.paymentPlan]}`}`}
        actions={
          <Link href={`/admin/orders/${order.id}/invoice`} className={buttonClass("outline")}>
            <Printer className="size-4" aria-hidden="true" />
            Print invoice
          </Link>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card className="overflow-hidden">
            <CardHeader title="Items" description="Snapshot at the time of purchase." />
            <TableWrap label="Order items">
              <thead>
                <tr>
                  <Th>Product</Th>
                  <Th className="text-right">Unit price</Th>
                  <Th className="text-right">Qty</Th>
                  <Th className="text-right">Total</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 bg-white">
                {order.items.map((item, i) => (
                  <tr key={`${item.sku}-${i}`}>
                    <Td className="min-w-[240px]">
                      <div className="flex items-center gap-3">
                        <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-neutral-200 bg-neutral-50">
                          {item.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.image} alt="" className="size-full object-cover" loading="lazy" />
                          ) : (
                            <ImageOff className="size-4 text-neutral-400" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link href={`/admin/products/${item.productId}/edit`} className="font-medium text-neutral-900 underline-offset-2 hover:underline">
                            {item.name}
                          </Link>
                          {item.variantName ? <p className="text-xs text-neutral-500">{item.variantName}</p> : null}
                          {item.customText ? (
                            <p className="mt-1 whitespace-pre-line rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">
                              <span className="font-semibold">Text: </span>
                              {item.customText}
                            </p>
                          ) : null}
                          {item.designFile ? (
                            <a
                              href={`/admin/files/${encodeURIComponent(item.designFile.key)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-violet-700 underline-offset-2 hover:underline"
                            >
                              <Download className="size-3.5" aria-hidden="true" />
                              {item.designFile.name}
                            </a>
                          ) : null}
                        </div>
                      </div>
                    </Td>
                    <Td className="text-right whitespace-nowrap tabular-nums">{formatPrice(item.unitPrice)}</Td>
                    <Td className="text-right tabular-nums">{item.quantity}</Td>
                    <Td className="text-right font-medium whitespace-nowrap tabular-nums">{formatPrice(item.lineTotal)}</Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <dl className="space-y-1.5 border-t border-neutral-200 px-5 py-4 text-sm">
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
                  <dt className="text-neutral-600">Tax</dt>
                  <dd className="tabular-nums">{formatPrice(order.tax, order.currency)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between border-t border-neutral-200 pt-2 text-base font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatPrice(order.total, order.currency)}</dd>
              </div>
              {order.paymentMethod !== "cod" ? (
                <>
                  <div className="flex justify-between">
                    <dt className="text-neutral-600">Advance ({PAYMENT_PLAN_LABELS[order.paymentPlan]})</dt>
                    <dd className="tabular-nums">{formatPrice(order.advanceAmount, order.currency)}</dd>
                  </div>
                  {order.balanceDue > 0 ? (
                    <div className="flex justify-between">
                      <dt className="text-neutral-600">Balance before dispatch</dt>
                      <dd className="tabular-nums">{formatPrice(order.balanceDue, order.currency)}</dd>
                    </div>
                  ) : null}
                </>
              ) : null}
            </dl>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader title="Customer" />
              <CardBody>
                <dl className="divide-y divide-neutral-100">
                  <InfoRow label="Name">{order.customerName}</InfoRow>
                  <InfoRow label="Checkout">{order.customerId ? "Registered account" : "Guest"}</InfoRow>
                  <InfoRow label="Phone">
                    <a href={`tel:${order.phone}`} className="underline-offset-2 hover:underline">
                      {order.phone}
                    </a>
                  </InfoRow>
                  <InfoRow label="Email">
                    {order.email ? (
                      <a href={`mailto:${order.email}`} className="underline-offset-2 hover:underline">
                        {order.email}
                      </a>
                    ) : (
                      <span className="text-neutral-400">Not provided</span>
                    )}
                  </InfoRow>
                </dl>
                <Link
                  href={`/admin/orders?search=${encodeURIComponent(order.phone)}`}
                  className="mt-3 inline-block text-sm font-medium text-neutral-700 underline underline-offset-2 hover:text-neutral-900"
                >
                  View all orders from this customer
                </Link>
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Delivery" />
              <CardBody>
                <dl className="divide-y divide-neutral-100">
                  <InfoRow label="Address">
                    <span className="whitespace-pre-line">{order.shippingAddress}</span>
                  </InfoRow>
                  {order.landmark ? <InfoRow label="Landmark">{order.landmark}</InfoRow> : null}
                  <InfoRow label="City">{order.city}</InfoRow>
                  {order.province ? <InfoRow label="Province">{order.province}</InfoRow> : null}
                  {order.postalCode ? <InfoRow label="Postal code">{order.postalCode}</InfoRow> : null}
                </dl>
              </CardBody>
            </Card>
          </div>

          {order.customerNote ? (
            <Card>
              <CardHeader title="Customer note" />
              <CardBody>
                <p className="text-sm whitespace-pre-line text-neutral-800">{order.customerNote}</p>
              </CardBody>
            </Card>
          ) : null}

          <Card>
            <CardHeader title="Status timeline" />
            <CardBody>
              {history.length === 0 ? (
                <p className="text-sm text-neutral-500">No status changes recorded.</p>
              ) : (
                <ol className="relative space-y-5 border-l border-neutral-200 pl-6">
                  {history.map((event, i) => (
                    <li key={`${event.status}-${event.at}-${i}`} className="relative">
                      <span
                        className={`absolute top-1 -left-[29px] size-2.5 rounded-full ring-4 ring-white ${statusDotClass(event.status)}`}
                        aria-hidden="true"
                      />
                      <p className="text-sm font-medium text-neutral-900">{ORDER_STATUS_LABELS[event.status]}</p>
                      <p className="text-xs text-neutral-500">
                        <time dateTime={event.at}>{formatDateTime(event.at)}</time>
                      </p>
                      {event.note ? <p className="mt-1 text-sm whitespace-pre-line text-neutral-700">{event.note}</p> : null}
                    </li>
                  ))}
                </ol>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <OrderStatusControl key={`status-${order.updatedAt}`} order={actionOrder} />
          <Card>
            <CardHeader title="Customer emails" />
            <CardBody className="space-y-3">
              {order.email ? (
                <p className="text-sm text-neutral-600">
                  Sent automatically to <span className="font-medium text-neutral-900">{order.email}</span> when you verify or reject the payment, and when you
                  mark the order Shipped or Delivered (with a review link).
                </p>
              ) : (
                <p className="text-sm text-neutral-600">This order has no email address, so status emails are not sent. Keep the customer updated on WhatsApp.</p>
              )}
              {canRemindBalance(order) ? <BalanceReminderButton orderId={order.id} balance={formatPrice(order.balanceDue, order.currency)} /> : null}
            </CardBody>
          </Card>
          {isReviewableStatus(order.orderStatus) ? (
            <Card>
              <CardHeader title="Customer review" description="Send the customer a WhatsApp message with their review link." />
              <CardBody>
                <a href={reviewRequestLink(order)} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "md", "w-full")}>
                  Ask for review on WhatsApp
                </a>
                <Link href="/admin/reviews" className="mt-3 inline-block text-sm text-neutral-600 underline underline-offset-2 hover:text-neutral-900">
                  See reviews waiting for approval
                </Link>
              </CardBody>
            </Card>
          ) : null}
          <PaymentStatusControl key={`payment-${order.updatedAt}`} order={actionOrder} />
          <AdminNoteEditor key={`note-${order.updatedAt}`} order={actionOrder} />
        </div>
      </div>
    </>
  );
}
