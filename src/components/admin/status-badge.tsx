import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderStatus,
  type PaymentStatus,
} from "@/modules/orders/order.types";
import { Badge, type BadgeTone } from "./ui";

/** One consistent colour per order status across the admin (list, detail, dashboard). */
export const ORDER_STATUS_TONES: Record<OrderStatus, BadgeTone> = {
  pending: "amber",
  confirmed: "sky",
  processing: "indigo",
  shipped: "violet",
  delivered: "emerald",
  cancelled: "red",
  returned: "orange",
};

export const PAYMENT_STATUS_TONES: Record<PaymentStatus, BadgeTone> = {
  unpaid: "neutral",
  pending_verification: "amber",
  advance_paid: "sky",
  paid: "emerald",
  rejected: "red",
  refunded: "orange",
};

const DOT: Record<BadgeTone, string> = {
  neutral: "bg-neutral-500",
  dark: "bg-white",
  amber: "bg-amber-500",
  sky: "bg-sky-500",
  indigo: "bg-indigo-500",
  violet: "bg-violet-500",
  emerald: "bg-emerald-600",
  red: "bg-red-600",
  orange: "bg-orange-500",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const tone = ORDER_STATUS_TONES[status];
  return (
    <Badge tone={tone}>
      <span className={`size-1.5 rounded-full ${DOT[tone]}`} aria-hidden="true" />
      {ORDER_STATUS_LABELS[status]}
    </Badge>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const tone = PAYMENT_STATUS_TONES[status];
  return (
    <Badge tone={tone}>
      <span className="sr-only">Payment: </span>
      {PAYMENT_STATUS_LABELS[status]}
    </Badge>
  );
}

export function statusDotClass(status: OrderStatus) {
  return DOT[ORDER_STATUS_TONES[status]];
}
