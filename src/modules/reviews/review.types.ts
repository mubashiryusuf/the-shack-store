import type { OrderStatus } from "@/modules/orders/order.types";

/** Client-safe review constants and DTOs. */

export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

/** Approved reviews with at least this many stars appear on the homepage automatically. */
export const HOMEPAGE_MIN_RATING = 4;

/** An order can be reviewed once it is on its way or delivered. */
export const REVIEWABLE_ORDER_STATUSES: readonly OrderStatus[] = ["shipped", "delivered"];

export function isReviewableStatus(status: OrderStatus): boolean {
  return REVIEWABLE_ORDER_STATUSES.includes(status);
}

/** Everything the admin sees. */
export interface ReviewDTO {
  id: string;
  productId: string;
  productName: string;
  orderId: string;
  orderNumber: string;
  name: string;
  city: string;
  rating: number;
  body: string;
  status: ReviewStatus;
  createdAt: string;
}

/** What the storefront shows: no order details. */
export interface PublicReviewDTO {
  id: string;
  name: string;
  city: string;
  rating: number;
  body: string;
  productName: string;
  createdAt: string;
}

export interface ReviewSummary {
  /** Average of approved ratings, rounded to one decimal; 0 when there are none. */
  average: number;
  count: number;
  /** Count of approved reviews per star, index 0 = 1 star … index 4 = 5 stars. */
  breakdown: [number, number, number, number, number];
}

/** One product of an order, as shown on the "write a review" form. */
export interface ReviewableItem {
  productId: string;
  name: string;
  image: string;
  /** Already reviewed from this order (one review per product per order). */
  reviewed: boolean;
}

export interface ReviewOrderLookup {
  orderNumber: string;
  firstName: string;
  city: string;
  items: ReviewableItem[];
}
