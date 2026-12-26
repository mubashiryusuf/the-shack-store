import { STORE_TIMEZONE } from "@/lib/utils";
import { ORDER_STATUSES, type OrderStatus } from "@/modules/orders/order.types";
import { LOW_STOCK_THRESHOLD } from "@/modules/products/product.types";
import {
  countOrdersByStatus,
  findLowStockProducts,
  findRecentOrders,
  productCounts,
  salesByDay,
  siteCounts,
  sumRevenue,
} from "./dashboard.repository";
import type { DashboardStats } from "./dashboard.types";

const DAY_MS = 24 * 60 * 60 * 1000;
const SALES_DAYS = 30;

/** YYYY-MM-DD of `date` in the store timezone. */
function karachiDate(date: Date): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: STORE_TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** The last `days` store-local dates, oldest first, ending today. */
export function lastNDates(days: number, now = new Date()): string[] {
  const dates: string[] = [];
  for (let i = days - 1; i >= 0; i--) dates.push(karachiDate(new Date(now.getTime() - i * DAY_MS)));
  return dates;
}

export async function getDashboardStats(now = new Date()): Promise<DashboardStats> {
  const dates = lastNDates(SALES_DAYS, now);
  // Start of the oldest day in Karachi (UTC+5, no DST).
  const since = new Date(`${dates[0]}T00:00:00+05:00`);

  const [statusRows, revenue, products, lowStock, recent, daily, site] = await Promise.all([
    countOrdersByStatus(),
    sumRevenue(),
    productCounts(),
    findLowStockProducts(LOW_STOCK_THRESHOLD, 10),
    findRecentOrders(8),
    salesByDay(since),
    siteCounts(since),
  ]);

  const ordersByStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<OrderStatus, number>;
  let totalOrders = 0;
  for (const row of statusRows) {
    if (row._id in ordersByStatus) ordersByStatus[row._id] = row.count;
    totalOrders += row.count;
  }

  const byDate = new Map(daily.map((d) => [d._id, d]));

  return {
    totalOrders,
    revenue,
    ordersByStatus,
    totalProducts: products.total,
    activeProducts: products.active,
    featuredProducts: site.featuredProducts,
    outOfStockProducts: site.outOfStock,
    categories: { total: site.categoriesTotal, active: site.categoriesActive },
    customers: { total: site.customers, new30d: site.newCustomers },
    subscribers: { total: site.subscribers, new30d: site.newSubscribers },
    last30d: daily.reduce((acc, d) => ({ revenue: acc.revenue + d.revenue, orders: acc.orders + d.orders }), { revenue: 0, orders: 0 }),
    lowStockProducts: lowStock.map((p) => ({ id: String(p._id), name: p.name, sku: p.sku, stock: p.stock })),
    recentOrders: recent.map((o) => ({
      id: String(o._id),
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      total: o.total,
      orderStatus: o.orderStatus,
      paymentStatus: o.paymentStatus,
      createdAt: new Date(o.createdAt).toISOString(),
    })),
    salesByDay: dates.map((date) => ({
      date,
      revenue: byDate.get(date)?.revenue ?? 0,
      orders: byDate.get(date)?.orders ?? 0,
    })),
  };
}
