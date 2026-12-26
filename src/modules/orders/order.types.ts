export const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Human-readable order number, e.g. TS-261114-AB12C (see generateOrderNumber). */
export const ORDER_NUMBER_PATTERN = /^TS-\d{6}-[A-Z0-9]{5}$/;

/** Normalise user input to an order number, or null when it isn't one. */
export function parseOrderNumber(value: string | null | undefined): string | null {
  const candidate = value?.trim().toUpperCase() ?? "";
  return ORDER_NUMBER_PATTERN.test(candidate) ? candidate : null;
}

/**
 * Payment lifecycle for advance-payment orders:
 *  pending_verification → the customer uploaded a receipt; an admin checks it.
 *  advance_paid         → the 50% advance is verified; the balance is due before dispatch.
 *  paid                 → everything is received.
 *  rejected             → the receipt could not be verified (the customer is asked to resend).
 * "unpaid" remains for older Cash on Delivery orders.
 */
export const PAYMENT_STATUSES = ["unpaid", "pending_verification", "advance_paid", "paid", "rejected", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** How the customer paid the advance. "cod" only exists on older orders and can no longer be chosen. */
export const PAYMENT_METHODS = ["bank_transfer", "easypaisa", "jazzcash", "cod"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
/** Methods a customer may choose at checkout. */
export const CHECKOUT_PAYMENT_METHODS = ["bank_transfer", "easypaisa", "jazzcash"] as const satisfies readonly PaymentMethod[];
export type CheckoutPaymentMethod = (typeof CHECKOUT_PAYMENT_METHODS)[number];

/** full = 100% advance; partial = 50% of the goods + delivery fee now, balance before dispatch. Same total on both. */
export const PAYMENT_PLANS = ["full", "partial"] as const;
export type PaymentPlan = (typeof PAYMENT_PLANS)[number];
export const ADVANCE_PERCENT = 50;

export const PAYMENT_PLAN_LABELS: Record<PaymentPlan, string> = {
  full: "100% advance",
  partial: "50% advance",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};
export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: "Unpaid",
  pending_verification: "Pending payment verification",
  advance_paid: "Advance received",
  paid: "Paid",
  rejected: "Receipt not verified",
  refunded: "Refunded",
};
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  bank_transfer: "Bank transfer",
  easypaisa: "EasyPaisa",
  jazzcash: "JazzCash",
  cod: "Cash on Delivery",
};

/**
 * Allowed order status transitions. Terminal states: cancelled, returned.
 * Cancelling restores reserved stock.
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "shipped", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

/**
 * Allowed payment status changes. Some exist only to correct mistakes
 * (e.g. "paid → advance_paid"). Refunds only follow a payment.
 */
export const PAYMENT_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  unpaid: ["pending_verification", "advance_paid", "paid"],
  pending_verification: ["advance_paid", "paid", "rejected"],
  advance_paid: ["paid", "pending_verification", "refunded"],
  paid: ["unpaid", "advance_paid", "refunded"],
  rejected: ["pending_verification", "advance_paid", "paid"],
  refunded: ["paid"],
};

const RECEIVED: readonly PaymentStatus[] = ["advance_paid", "paid"];

/**
 * Payment statuses an admin may set next for an order. A cancelled order can't
 * receive money, and "advance received" only applies to the 50% plan.
 */
export function allowedPaymentStatuses(order: {
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentPlan?: PaymentPlan;
}): PaymentStatus[] {
  return PAYMENT_TRANSITIONS[order.paymentStatus].filter(
    (s) => !(RECEIVED.includes(s) && order.orderStatus === "cancelled") && !(s === "advance_paid" && order.paymentPlan === "full"),
  );
}

/** Uploaded file stored privately with an order (design reference or payment receipt). */
export interface OrderFileRef {
  /** Unguessable id; the file itself can only be downloaded by an admin. */
  key: string;
  name: string;
  size: number;
  contentType: string;
}

/** Snapshot of the product at purchase time; never changes after the order is placed. */
export interface OrderItem {
  productId: string;
  name: string;
  sku: string;
  variantName: string | null;
  image: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  /** Name / text or other personalisation entered by the customer. */
  customText: string;
  /** Customer's design / logo / reference file, if uploaded. */
  designFile: OrderFileRef | null;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  note: string;
  at: string;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  /** Customer account that placed the order; null for guest checkout. */
  customerId: string | null;
  customerName: string;
  phone: string;
  email: string;
  shippingAddress: string;
  city: string;
  province: string;
  postalCode: string;
  landmark: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
  currency: string;
  paymentMethod: PaymentMethod;
  paymentPlan: PaymentPlan;
  /** Amount the customer pays in advance (whole PKR). */
  advanceAmount: number;
  /** Amount still due before dispatch (0 for the full-advance plan). */
  balanceDue: number;
  /** Payment screenshot / receipt uploaded at checkout. */
  paymentReceipt: OrderFileRef | null;
  /** Transaction ID / reference entered by the customer. */
  transactionRef: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  statusHistory: OrderStatusEvent[];
  customerNote: string;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

/** What the customer sees after checkout: no internal fields. */
export type OrderConfirmationDTO = Pick<
  OrderDTO,
  | "orderNumber"
  | "customerName"
  | "phone"
  | "email"
  | "city"
  | "items"
  | "subtotal"
  | "deliveryFee"
  | "tax"
  | "total"
  | "currency"
  | "paymentMethod"
  | "paymentPlan"
  | "advanceAmount"
  | "balanceDue"
  | "paymentStatus"
  | "createdAt"
>;

/** One step of the public status timeline. Notes are omitted: they may be internal. */
export interface OrderTimelineEvent {
  status: OrderStatus;
  at: string;
}

/**
 * What the public order-tracking page shows (order number + phone required).
 * Deliberately excludes the street address, email and any admin notes.
 */
export type OrderTrackingDTO = Pick<
  OrderDTO,
  | "orderNumber"
  | "city"
  | "items"
  | "subtotal"
  | "deliveryFee"
  | "tax"
  | "total"
  | "currency"
  | "paymentMethod"
  | "paymentPlan"
  | "advanceAmount"
  | "balanceDue"
  | "paymentStatus"
  | "orderStatus"
  | "createdAt"
> & { timeline: OrderTimelineEvent[] };

/** An order as its signed-in owner sees it in their account: tracking data plus their own delivery details. */
export type CustomerOrderDTO = OrderTrackingDTO &
  Pick<OrderDTO, "customerName" | "phone" | "shippingAddress" | "province" | "postalCode" | "landmark">;

/** Customer-facing explanation of each status. */
export const ORDER_STATUS_DESCRIPTIONS: Record<OrderStatus, string> = {
  pending: "We have received your order and are verifying your payment receipt.",
  confirmed: "Your payment is verified. We will share your digital mockup on WhatsApp for approval.",
  processing: "Your order is being made and packed.",
  shipped: "Your order is on its way.",
  delivered: "Your order has been delivered. Enjoy!",
  cancelled: "This order was cancelled.",
  returned: "This order was returned.",
};

/** The normal delivery path, used to draw the progress tracker. */
export const ORDER_PROGRESS_STEPS = ["pending", "confirmed", "processing", "shipped", "delivered"] as const satisfies readonly OrderStatus[];

export interface CartLineInput {
  productId: string;
  variantSku?: string | null;
  quantity: number;
  customText?: string;
  designFileKey?: string | null;
}

/** Charges and amounts for one payment plan (whole PKR). */
export interface PlanQuote {
  deliveryFee: number;
  tax: number;
  total: number;
  /** Advance to pay now. */
  payNow: number;
  /** Remaining amount, payable before dispatch. */
  balanceDue: number;
}

/** Server-priced cart line used by the cart page and checkout summary. */
export interface PricedCartLine {
  productId: string;
  variantSku: string | null;
  slug: string;
  name: string;
  variantName: string | null;
  image: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  availableStock: number;
  /**
   * Problem with this line, if any: removed/unpublished product, or insufficient stock
   * (counted across every line of the same product option).
   */
  issue: "unavailable" | "insufficient_stock" | null;
}

/** Server-priced cart. `lines` follow the request order. Top-level charges are for the full-advance plan. */
export interface PricedCart {
  lines: PricedCartLine[];
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
  currency: string;
  plans: Record<PaymentPlan, PlanQuote>;
  /** Optional promotion: subtotals at or above this ship free on either plan; null = delivery always charged. */
  freeDeliveryThreshold: number | null;
  hasIssues: boolean;
}

export interface AdminOrderQuery {
  search?: string; // order number, customer name or phone
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  from?: string; // YYYY-MM-DD (Asia/Karachi)
  to?: string; // YYYY-MM-DD (Asia/Karachi), inclusive
  page?: number;
  limit?: number;
}
