"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Printer } from "lucide-react";
import { BUSINESS } from "@/content/business";
import { useStoreInfo } from "@/components/business/store-info-provider";
import { formatPrice } from "@/lib/utils";
import { formatDay, formatPickup, formatTime } from "@/modules/pickups/pickup.rules";
import { ORDER_TYPE_LABELS, PAY_METHOD_LABELS, PICKUP_SOURCE_LABELS, nextStatuses, statusLabel, type PickupDTO, type PickupStatus } from "@/modules/pickups/pickup.types";
import { apiClient } from "@/services/api-client";
import { useBillPrinter } from "./bill";
import { ConfirmDialog } from "./confirm-dialog";
import { PaymentFields, paymentInput, type PaymentChoice } from "./payment-fields";
import { useToast } from "./toast";
import { Badge, Button, TableWrap, Td, Th, buttonClass, type BadgeTone } from "./ui";
import { useApiErrorHandler } from "./use-api-error";

const TONES: Record<PickupStatus, BadgeTone> = { received: "amber", preparing: "sky", ready: "emerald", on_the_way: "indigo", collected: "neutral", cancelled: "red", no_show: "orange" };
const ACTIONS: Record<PickupStatus, string> = { received: "", preparing: "Start making", ready: "Mark ready", on_the_way: "Send out", collected: "Collected", cancelled: "Cancel", no_show: "Not collected" };
const TOASTS: Record<PickupStatus, string> = { received: "", preparing: "Order started.", ready: "Order is ready.", on_the_way: "Order is on the way.", collected: "Order handed over.", cancelled: "Order cancelled.", no_show: "Marked as not collected." };
/** These end an order without a sale, so they ask first. */
const FINAL: PickupStatus[] = ["cancelled", "no_show"];

const actionLabel = (p: PickupDTO, to: PickupStatus) => (p.type === "delivery" && to === "collected" ? "Delivered" : p.type === "delivery" && to === "no_show" ? "Not delivered" : ACTIONS[to]);

/** Customers aren't messaged automatically, so staff get a ready-written WhatsApp message. */
function customerMessage(p: PickupDTO, address: string): string | null {
  if (!p.phone) return null;
  const text =
    p.status === "on_the_way"
      ? `Hi ${p.name}, your ${BUSINESS.name} order ${p.reference} is on its way. ${p.paid ? "It is already paid." : `The total is ${formatPrice(p.total)}.`}`
      : p.status === "ready" && p.type === "takeaway"
      ? `Hi ${p.name}, your order ${p.reference} is ready to collect from ${BUSINESS.name}, ${address}. The total is ${formatPrice(p.total)}.`
      : p.status === "cancelled"
        ? `Hi ${p.name}, your ${BUSINESS.name} order ${p.reference} for ${formatPickup(p.date, p.time)} is cancelled.`
        : null;
  return text && `https://wa.me/92${p.phone.slice(1)}?text=${encodeURIComponent(text)}`;
}

export function PickupTable({ orders, showDate = false }: { orders: PickupDTO[]; showDate?: boolean }) {
  const router = useRouter();
  const { address } = useStoreInfo();
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const [busy, setBusy] = useState<string | null>(null);
  const { printBill, billSheet } = useBillPrinter();
  const [paying, setPaying] = useState<{ order: PickupDTO; choice: PaymentChoice } | null>(null);
  const [asking, setAsking] = useState<{ order: PickupDTO; to: PickupStatus } | null>(null);

  async function move(order: PickupDTO, to: PickupStatus) {
    setBusy(order.id);
    try {
      await apiClient.patch<PickupDTO>(`/admin/pickups/${order.id}`, { status: to });
      toast.success(TOASTS[to]);
      setAsking(null);
    } catch (error) {
      handleError(error, "Could not update the order.");
    } finally {
      setBusy(null);
      router.refresh();
    }
  }

  async function pay() {
    if (!paying) return;
    const { order, choice } = paying;
    if (choice.method === "cash" && choice.received !== "" && Number(choice.received) < order.total) return;
    setBusy(order.id);
    try {
      const { data } = await apiClient.post<PickupDTO>(`/admin/pickups/${order.id}/payment`, paymentInput(choice));
      toast.success(`${formatPrice(data.total)} paid.`);
      setPaying(null);
    } catch (error) {
      handleError(error, "Could not save the payment.");
    } finally {
      setBusy(null);
      router.refresh();
    }
  }

  return (
    <>
      <TableWrap label="Orders">
        <thead>
          <tr>
            <Th>For</Th>
            <Th>Order</Th>
            <Th className="text-right">Total</Th>
            <Th>Customer</Th>
            <Th>Status</Th>
            <Th className="text-right">
              <span className="sr-only">Actions</span>
            </Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100 bg-white">
          {orders.map((p) => {
            const message = customerMessage(p, address);
            return (
              <tr key={p.id} className="align-top hover:bg-neutral-50">
                <Td className="text-base font-semibold whitespace-nowrap text-neutral-900 tabular-nums">
                  {showDate ? <span className="block text-xs font-normal text-neutral-600">{formatDay(p.date, "short")}</span> : null}
                  {formatTime(p.time)}
                  <Badge tone={p.type === "delivery" ? "indigo" : "neutral"} className="mt-1.5 flex! w-fit">
                    {ORDER_TYPE_LABELS[p.type]}
                  </Badge>
                </Td>
                <Td className="min-w-56">
                  <ul className="space-y-0.5 text-neutral-900">
                    {p.items.map((i) => (
                      <li key={i.name}>
                        <span className="font-semibold tabular-nums">{i.qty} x</span> {i.name}
                      </li>
                    ))}
                  </ul>
                  {p.notes ? <p className="mt-1.5 max-w-xs font-medium break-words text-amber-700">Note: {p.notes}</p> : null}
                </Td>
                <Td className="text-right font-semibold whitespace-nowrap text-neutral-900 tabular-nums">
                  {formatPrice(p.total)}
                  {p.discount > 0 ? <span className="block text-xs font-normal text-neutral-600">{p.discountLabel === "Discount" ? "" : `${p.discountLabel}, `}{formatPrice(p.discount)} less</span> : null}
                  {p.status === "cancelled" || (p.status === "no_show" && !p.paid) ? null : (
                    <span className="mt-1.5 flex flex-col items-end gap-1">
                      <Badge tone={p.paid ? "emerald" : "amber"}>{p.paid ? (p.payMethod ? PAY_METHOD_LABELS[p.payMethod] : "Paid") : "Not paid"}</Badge>
                      {p.paid && p.payMethod ? (
                        <button type="button" className="rounded text-xs font-normal text-neutral-600 underline underline-offset-2 hover:text-neutral-900 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none" aria-label={`Change how ${p.name} paid`} onClick={() => setPaying({ order: p, choice: { method: p.payMethod || "cash", received: "" } })}>
                          Change
                        </button>
                      ) : null}
                    </span>
                  )}
                </Td>
                <Td>
                  <span className="block font-medium text-neutral-900">{p.name}</span>
                  {p.phone ? (
                    <a href={`tel:${p.phone}`} className="text-neutral-600 underline-offset-2 hover:underline">
                      {p.phone}
                    </a>
                  ) : null}
                  {p.address ? <span className="block max-w-56 text-neutral-800">{p.address}</span> : null}
                  <span className="block text-xs text-neutral-600">{p.reference}</span>
                  <span className="block text-xs text-neutral-600">
                    {PICKUP_SOURCE_LABELS[p.source]}
                    {p.createdBy ? `, added by ${p.createdBy}` : ""}
                  </span>
                </Td>
                <Td>
                  <Badge tone={TONES[p.status]}>{statusLabel(p.type, p.status)}</Badge>
                </Td>
                <Td>
                  <div className="flex flex-wrap justify-end gap-2">
                    {!p.paid && p.status !== "cancelled" && p.status !== "no_show" ? (
                      <Button size="sm" disabled={busy !== null} aria-label={`Take payment from ${p.name}`} onClick={() => setPaying({ order: p, choice: { method: "cash", received: "" } })}>
                        Take payment
                      </Button>
                    ) : null}
                    {nextStatuses(p.type, p.status).map((to, i) => (
                      <Button
                        key={to}
                        size="sm"
                        variant={i > 0 ? "outline" : p.paid ? "primary" : "secondary"}
                        disabled={busy !== null}
                        aria-label={`${actionLabel(p, to)}: ${p.name}, ${formatTime(p.time)}`}
                        onClick={() => (FINAL.includes(to) ? setAsking({ order: p, to }) : void move(p, to))}
                      >
                        {actionLabel(p, to)}
                      </Button>
                    ))}
                    <Button size="sm" variant="outline" aria-label={`Print the bill for ${p.name}, ${p.reference}`} onClick={() => printBill(p)}>
                      <Printer className="size-4" aria-hidden="true" />
                      Bill
                    </Button>
                    {message ? (
                      <a href={message} target="_blank" rel="noopener noreferrer" className={buttonClass("outline", "sm")}>
                        Tell customer
                        <span className="sr-only"> {p.name} on WhatsApp (opens in a new tab)</span>
                      </a>
                    ) : null}
                  </div>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </TableWrap>
      <ConfirmDialog
        open={asking !== null}
        destructive
        title={asking?.to === "no_show" ? (asking.order.type === "delivery" ? `Could the order for ${asking.order.name} not be delivered?` : `Did ${asking.order.name} not collect?`) : `Cancel ${asking?.order.name}'s order?`}
        description={asking?.to === "no_show"
            ? asking.order.paid
              ? "The order is closed. It still counts as a sale, because it was paid. This can't be undone."
              : "The order is closed and left out of today's sales. This can't be undone."
            : `${asking?.order.paid ? `Give back ${formatPrice(asking.order.total)}. ` : ""}What it used goes back into the stock. Let them know, because they aren't told automatically. This can't be undone.`}
        confirmLabel={asking?.to === "no_show" ? (asking.order.type === "delivery" ? "Mark not delivered" : "Mark not collected") : "Cancel order"}
        cancelLabel="Keep order"
        loading={busy !== null}
        onConfirm={() => asking && void move(asking.order, asking.to)}
        onCancel={() => setAsking(null)}
      />
      <ConfirmDialog
        open={paying !== null}
        title={paying ? `${formatPrice(paying.order.total)} from ${paying.order.name}` : ""}
        confirmLabel="Save payment"
        loading={busy !== null}
        onConfirm={() => void pay()}
        onCancel={() => setPaying(null)}
      >
        {paying ? <PaymentFields id="pay" total={paying.order.total} value={paying.choice} onChange={(choice) => setPaying({ ...paying, choice })} /> : null}
      </ConfirmDialog>
      {billSheet}
    </>
  );
}
