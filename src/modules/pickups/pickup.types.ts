export const PICKUP_STATUSES = ["received", "preparing", "ready", "on_the_way", "collected", "cancelled", "no_show"] as const;
export type PickupStatus = (typeof PICKUP_STATUSES)[number];

/** Where an order came from. Everything but "website" is added by staff in the admin. */
export const PICKUP_SOURCES = ["website", "counter", "whatsapp", "phone"] as const;
export type PickupSource = (typeof PICKUP_SOURCES)[number];

export const PICKUP_SOURCE_LABELS: Record<PickupSource, string> = {
  website: "Website",
  counter: "At the counter",
  whatsapp: "WhatsApp",
  phone: "Phone call",
};

export const ORDER_TYPES = ["takeaway", "delivery"] as const;
export type OrderType = (typeof ORDER_TYPES)[number];
export const ORDER_TYPE_LABELS: Record<OrderType, string> = { takeaway: "Takeaway", delivery: "Delivery" };

export const PAY_METHODS = ["cash", "easypaisa", "jazzcash", "card"] as const;
export type PayMethod = (typeof PAY_METHODS)[number];
export const PAY_METHOD_LABELS: Record<PayMethod, string> = { cash: "Cash", easypaisa: "EasyPaisa", jazzcash: "JazzCash", card: "Card" };

export const PICKUP_STATUS_LABELS: Record<PickupStatus, string> = {
  received: "Order received",
  preparing: "Being made",
  ready: "Ready to collect",
  on_the_way: "On the way",
  collected: "Collected",
  cancelled: "Cancelled",
  no_show: "Not collected",
};

/** Orders the kitchen or counter still has to deal with. */
export const OPEN_STATUSES: readonly PickupStatus[] = ["received", "preparing", "ready", "on_the_way"];

const TRANSITIONS: Record<PickupStatus, readonly PickupStatus[]> = {
  received: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["collected", "no_show"],
  on_the_way: ["collected", "no_show"],
  collected: [],
  cancelled: [],
  no_show: [],
};

/** What staff can move an order to. A delivery leaves the shop before it is handed over. */
export function nextStatuses(type: OrderType, status: PickupStatus): readonly PickupStatus[] {
  return type === "delivery" && status === "ready" ? ["on_the_way", "cancelled"] : TRANSITIONS[status];
}

/** The status in words that fit the kind of order. */
export function statusLabel(type: OrderType, status: PickupStatus): string {
  if (type === "delivery") {
    if (status === "ready") return "Ready to send";
    if (status === "collected") return "Delivered";
    if (status === "no_show") return "Not delivered";
  }
  return PICKUP_STATUS_LABELS[status];
}

/** Counts towards sales: not cancelled, and not left uncollected unless it was paid for anyway. */
export function isSale(order: { status: PickupStatus; paid?: boolean }): boolean {
  return order.status !== "cancelled" && (order.status !== "no_show" || order.paid === true);
}

/** Orders from before payments were recorded have no `paid`. They were paid when collected. */
export function isPaid(order: { status: PickupStatus; paid?: boolean }): boolean {
  return order.paid ?? order.status === "collected";
}

/** A line as it was ordered. Name and price are copied, so later menu edits don't change old orders. */
export interface PickupItem {
  productId: string;
  name: string;
  /** Whole PKR for one. */
  price: number;
  qty: number;
  /** Size or flavour ordered, by SKU. */
  option?: string;
  /** What one cost to make when it was sold. null or missing = not known. */
  cost?: number | null;
}

/** Kitchen stock an order took, so cancelling puts back exactly that. */
export interface StockUse {
  itemId: string;
  name: string;
  qty: number;
}

/** What a customer sees about their own order. */
export interface PickupConfirmationDTO {
  reference: string;
  /** YYYY-MM-DD, the day the kitchen opened. Times after midnight still belong to it. */
  date: string;
  /** Minutes after midnight on `date`; 24 * 60 and up is the early morning after. */
  time: number;
  name: string;
  items: PickupItem[];
  total: number;
  status: PickupStatus;
  /** Only until the kitchen starts. */
  canCancel: boolean;
}

/** Full order for the admin panel. */
export interface PickupDTO extends PickupConfirmationDTO {
  id: string;
  /** Empty when staff took the order without one. */
  phone: string;
  source: PickupSource;
  /** The staff member who added it. Empty for website orders. */
  createdBy: string;
  notes: string;
  type: OrderType;
  /** Delivery address. Empty for takeaway. */
  address: string;
  /** Before the discount. */
  subtotal: number;
  discount: number;
  /** "10% off" or a promo code. Empty without a discount. */
  discountLabel: string;
  paid: boolean;
  /** Empty while unpaid, and on orders from before payments were recorded. */
  payMethod: PayMethod | "";
  /** Cash handed over, for the change on the bill. */
  cashReceived: number | null;
  createdAt: string;
}

export interface PickupSlot {
  time: number;
  label: string;
  available: boolean;
}

export interface PickupDay {
  date: string;
  slots: PickupSlot[];
}
