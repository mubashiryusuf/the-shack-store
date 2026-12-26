"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BUSINESS } from "@/content/business";
import { formatPrice } from "@/lib/utils";
import { formatDay, formatPickup, formatTime } from "@/modules/pickups/pickup.rules";
import { PICKUP_SOURCE_LABELS, PICKUP_STATUS_LABELS, PICKUP_TRANSITIONS, type PickupDTO, type PickupStatus } from "@/modules/pickups/pickup.types";
import { apiClient } from "@/services/api-client";
import { ConfirmDialog } from "./confirm-dialog";
import { useToast } from "./toast";
import { Badge, Button, TableWrap, Td, Th, buttonClass, type BadgeTone } from "./ui";
import { useApiErrorHandler } from "./use-api-error";

const TONES: Record<PickupStatus, BadgeTone> = { received: "amber", preparing: "sky", ready: "emerald", collected: "neutral", cancelled: "red", no_show: "orange" };
const ACTIONS: Record<PickupStatus, string> = { received: "", preparing: "Start making", ready: "Mark ready", collected: "Collected", cancelled: "Cancel", no_show: "Not collected" };
const TOASTS: Record<PickupStatus, string> = { received: "", preparing: "Order started.", ready: "Order is ready.", collected: "Order handed over.", cancelled: "Order cancelled.", no_show: "Marked as not collected." };
/** These end an order without a sale, so they ask first. */
const FINAL: PickupStatus[] = ["cancelled", "no_show"];

/** Customers aren't messaged automatically, so staff get a ready-written WhatsApp message. */
function customerMessage(p: PickupDTO): string | null {
  if (!p.phone) return null;
  const text =
    p.status === "ready"
      ? `Hi ${p.name}, your order ${p.reference} is ready to collect from ${BUSINESS.name}, ${BUSINESS.address}. The total is ${formatPrice(p.total)}.`
      : p.status === "cancelled"
        ? `Hi ${p.name}, your ${BUSINESS.name} order ${p.reference} for ${formatPickup(p.date, p.time)} is cancelled.`
        : null;
  return text && `https://wa.me/92${p.phone.slice(1)}?text=${encodeURIComponent(text)}`;
}

export function PickupTable({ orders, showDate = false }: { orders: PickupDTO[]; showDate?: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const [busy, setBusy] = useState<string | null>(null);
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

  return (
    <>
      <TableWrap label="Orders">
        <thead>
          <tr>
            <Th>Pickup</Th>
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
            const message = customerMessage(p);
            return (
              <tr key={p.id} className="align-top hover:bg-neutral-50">
                <Td className="text-base font-semibold whitespace-nowrap text-neutral-900 tabular-nums">
                  {showDate ? <span className="block text-xs font-normal text-neutral-600">{formatDay(p.date, "short")}</span> : null}
                  {formatTime(p.time)}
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
                <Td className="text-right font-semibold whitespace-nowrap text-neutral-900 tabular-nums">{formatPrice(p.total)}</Td>
                <Td>
                  <span className="block font-medium text-neutral-900">{p.name}</span>
                  {p.phone ? (
                    <a href={`tel:${p.phone}`} className="text-neutral-600 underline-offset-2 hover:underline">
                      {p.phone}
                    </a>
                  ) : null}
                  <span className="block text-xs text-neutral-600">{p.reference}</span>
                  <span className="block text-xs text-neutral-600">
                    {PICKUP_SOURCE_LABELS[p.source]}
                    {p.createdBy ? `, added by ${p.createdBy}` : ""}
                  </span>
                </Td>
                <Td>
                  <Badge tone={TONES[p.status]}>{PICKUP_STATUS_LABELS[p.status]}</Badge>
                </Td>
                <Td>
                  <div className="flex flex-wrap justify-end gap-2">
                    {PICKUP_TRANSITIONS[p.status].map((to, i) => (
                      <Button
                        key={to}
                        size="sm"
                        variant={i === 0 ? "primary" : "outline"}
                        disabled={busy !== null}
                        aria-label={`${ACTIONS[to]}: ${p.name}, ${formatTime(p.time)}`}
                        onClick={() => (FINAL.includes(to) ? setAsking({ order: p, to }) : void move(p, to))}
                      >
                        {ACTIONS[to]}
                      </Button>
                    ))}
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
        title={asking?.to === "no_show" ? `Did ${asking.order.name} not collect?` : `Cancel ${asking?.order.name}'s order?`}
        description={asking?.to === "no_show" ? "The order is closed and left out of today's sales. This can't be undone." : "Let them know, because they aren't told automatically. This can't be undone."}
        confirmLabel={asking?.to === "no_show" ? "Mark not collected" : "Cancel order"}
        cancelLabel="Keep order"
        loading={busy !== null}
        onConfirm={() => asking && void move(asking.order, asking.to)}
        onCancel={() => setAsking(null)}
      />
    </>
  );
}
