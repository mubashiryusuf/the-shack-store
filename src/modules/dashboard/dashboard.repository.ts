import type { Types } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { STORE_TIMEZONE } from "@/lib/utils";
import { OrderModel, type OrderDoc } from "@/modules/orders/order.model";
import { REVENUE_MATCH, REVENUE_SUM } from "@/modules/orders/order.revenue";
import type { OrderStatus } from "@/modules/orders/order.types";
import { ProductModel } from "@/modules/products/product.model";
import { CategoryModel } from "@/modules/categories/category.model";
import { CustomerAccountModel } from "@/modules/accounts/account.model";
import { NewsletterSubscriberModel } from "@/modules/newsletter/newsletter.model";

/** Counts for the rest of the site: menu sections, customer accounts, newsletter. */
export async function siteCounts(since: Date) {
  await connectToDatabase();
  const [featuredProducts, outOfStock, categoriesTotal, categoriesActive, customers, newCustomers, subscribers, newSubscribers] =
    await Promise.all([
      ProductModel.countDocuments({ isArchived: false, isActive: true, isFeatured: true }),
      ProductModel.countDocuments({ isArchived: false, stock: 0 }),
      CategoryModel.countDocuments({}),
      CategoryModel.countDocuments({ isActive: true }),
      CustomerAccountModel.countDocuments({}),
      CustomerAccountModel.countDocuments({ createdAt: { $gte: since } }),
      NewsletterSubscriberModel.countDocuments({}),
      NewsletterSubscriberModel.countDocuments({ createdAt: { $gte: since } }),
    ]);
  return { featuredProducts, outOfStock, categoriesTotal, categoriesActive, customers, newCustomers, subscribers, newSubscribers };
}

export async function countOrdersByStatus(): Promise<{ _id: OrderStatus; count: number }[]> {
  await connectToDatabase();
  return OrderModel.aggregate<{ _id: OrderStatus; count: number }>([{ $group: { _id: "$orderStatus", count: { $sum: 1 } } }]);
}

export async function sumRevenue(): Promise<number> {
  await connectToDatabase();
  const [row] = await OrderModel.aggregate<{ total: number }>([
    { $match: REVENUE_MATCH },
    { $group: { _id: null, total: { $sum: "$total" } } },
  ]);
  return row?.total ?? 0;
}

export async function productCounts(): Promise<{ total: number; active: number }> {
  await connectToDatabase();
  const [total, active] = await Promise.all([
    ProductModel.countDocuments({ isArchived: false }),
    ProductModel.countDocuments({ isArchived: false, isActive: true }),
  ]);
  return { total, active };
}

export async function findLowStockProducts(
  threshold: number,
  limit: number,
): Promise<{ _id: Types.ObjectId; name: string; sku: string; stock: number }[]> {
  await connectToDatabase();
  return ProductModel.find({ isArchived: false, stock: { $lte: threshold } })
    .select({ name: 1, sku: 1, stock: 1 })
    .sort({ stock: 1, name: 1 })
    .limit(limit)
    .lean<{ _id: Types.ObjectId; name: string; sku: string; stock: number }[]>();
}

export type RecentOrderRow = Pick<
  OrderDoc,
  "_id" | "orderNumber" | "customerName" | "total" | "orderStatus" | "paymentStatus" | "createdAt"
>;

export async function findRecentOrders(limit: number): Promise<RecentOrderRow[]> {
  await connectToDatabase();
  return OrderModel.find()
    .select({ orderNumber: 1, customerName: 1, total: 1, orderStatus: 1, paymentStatus: 1, createdAt: 1 })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .lean<RecentOrderRow[]>();
}

/** Revenue (per definition) and order count per store-local (Asia/Karachi) day since `since`. */
export async function salesByDay(since: Date): Promise<{ _id: string; revenue: number; orders: number }[]> {
  await connectToDatabase();
  return OrderModel.aggregate<{ _id: string; revenue: number; orders: number }>([
    { $match: { createdAt: { $gte: since } } },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: STORE_TIMEZONE } },
        revenue: REVENUE_SUM,
        orders: { $sum: 1 },
      },
    },
  ]);
}
