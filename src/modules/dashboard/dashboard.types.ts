import type { OrderStatus } from "@/modules/orders/order.types";
import type { ProductDTO } from "@/modules/products/product.types";
import type { OrderDTO } from "@/modules/orders/order.types";

/**
 * Revenue definition (shown in the dashboard UI):
 *   Sum of `total` for orders where
 *     (orderStatus = "delivered" OR paymentStatus = "paid")
 *     AND orderStatus NOT IN ("cancelled", "returned")
 *     AND paymentStatus != "refunded".
 */
export const REVENUE_DEFINITION =
  "Sum of order totals that are delivered or marked paid, excluding cancelled, returned and refunded orders.";

export interface DashboardStats {
  totalOrders: number;
  revenue: number;
  ordersByStatus: Record<OrderStatus, number>;
  totalProducts: number;
  activeProducts: number;
  featuredProducts: number;
  outOfStockProducts: number;
  categories: { total: number; active: number };
  customers: { total: number; new30d: number };
  subscribers: { total: number; new30d: number };
  /** Totals over the last 30 days (same window as salesByDay). */
  last30d: { revenue: number; orders: number };
  lowStockProducts: Pick<ProductDTO, "id" | "name" | "sku" | "stock">[];
  recentOrders: Pick<OrderDTO, "id" | "orderNumber" | "customerName" | "total" | "orderStatus" | "paymentStatus" | "createdAt">[];
  /** Last 30 days, one entry per day (Asia/Karachi), revenue per definition above + order count. */
  salesByDay: { date: string; revenue: number; orders: number }[];
}
