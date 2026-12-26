/**
 * The single revenue definition used by the dashboard and customer totals
 * (see REVENUE_DEFINITION in dashboard.types.ts):
 *   (orderStatus = "delivered" OR paymentStatus = "paid")
 *   AND orderStatus NOT IN ("cancelled", "returned")
 *   AND paymentStatus != "refunded"
 */
import type { OrderStatus, PaymentStatus } from "./order.types";

const EXCLUDED_STATUSES: OrderStatus[] = ["cancelled", "returned"];
const REFUNDED: PaymentStatus = "refunded";

/** Query filter selecting revenue-counting orders. */
export const REVENUE_MATCH = {
  $or: [{ orderStatus: "delivered" }, { paymentStatus: "paid" }],
  orderStatus: { $nin: EXCLUDED_STATUSES },
  paymentStatus: { $ne: REFUNDED },
};

/** Aggregation boolean expression equivalent to REVENUE_MATCH (for use inside $group/$cond). */
export const REVENUE_EXPR = {
  $and: [
    { $or: [{ $eq: ["$orderStatus", "delivered"] }, { $eq: ["$paymentStatus", "paid"] }] },
    { $not: [{ $in: ["$orderStatus", EXCLUDED_STATUSES] }] },
    { $ne: ["$paymentStatus", REFUNDED] },
  ],
};

/** `$sum` operand adding an order's total only when it counts as revenue. */
export const REVENUE_SUM = { $sum: { $cond: [REVENUE_EXPR, "$total", 0] } };

/** Pure equivalent for in-memory checks and tests. */
export function countsAsRevenue(order: { orderStatus: OrderStatus; paymentStatus: PaymentStatus }): boolean {
  return (
    (order.orderStatus === "delivered" || order.paymentStatus === "paid") &&
    !EXCLUDED_STATUSES.includes(order.orderStatus) &&
    order.paymentStatus !== REFUNDED
  );
}
