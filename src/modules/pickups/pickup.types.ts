export const PICKUP_STATUSES = ["received", "preparing", "ready", "collected", "cancelled", "no_show"] as const;
export type PickupStatus = (typeof PICKUP_STATUSES)[number];

export const PICKUP_STATUS_LABELS: Record<PickupStatus, string> = {
  received: "Order received",
  preparing: "Being made",
  ready: "Ready to collect",
  collected: "Collected",
  cancelled: "Cancelled",
  no_show: "Not collected",
};

/** Orders the kitchen or counter still has to deal with. */
export const OPEN_STATUSES: readonly PickupStatus[] = ["received", "preparing", "ready"];

/** What staff can move an order to from each status. */
export const PICKUP_TRANSITIONS: Record<PickupStatus, readonly PickupStatus[]> = {
  received: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["collected", "no_show"],
  collected: [],
  cancelled: [],
  no_show: [],
};

/** A line as it was ordered. Name and price are copied, so later menu edits don't change old orders. */
export interface PickupItem {
  productId: string;
  name: string;
  /** Whole PKR for one. */
  price: number;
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
  phone: string;
  notes: string;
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
