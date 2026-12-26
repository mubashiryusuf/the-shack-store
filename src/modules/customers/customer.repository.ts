import type { PipelineStage } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { OrderModel } from "@/modules/orders/order.model";
import { REVENUE_SUM } from "@/modules/orders/order.revenue";

export interface CustomerRow {
  _id: string; // phone
  name: string;
  email: string;
  city: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: Date;
}

/** Group orders by phone, newest customers first, with pagination in a single aggregation. */
export async function aggregateCustomers(options: {
  search?: RegExp;
  skip: number;
  limit: number;
}): Promise<{ rows: CustomerRow[]; total: number }> {
  await connectToDatabase();
  const pipeline: PipelineStage[] = [];
  if (options.search) {
    // Find matching customers first, then aggregate ALL of their orders, so totals
    // are not limited to the orders whose name/email happened to match the search.
    const phones = await OrderModel.distinct("phone", {
      $or: [{ phone: options.search }, { customerName: options.search }, { email: options.search }],
    });
    if (phones.length === 0) return { rows: [], total: 0 };
    pipeline.push({ $match: { phone: { $in: phones } } });
  }
  pipeline.push(
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: "$phone",
        name: { $first: "$customerName" },
        email: { $first: "$email" },
        city: { $first: "$city" },
        orderCount: { $sum: 1 },
        totalSpent: REVENUE_SUM,
        lastOrderAt: { $max: "$createdAt" },
      },
    },
    { $sort: { lastOrderAt: -1, _id: 1 } },
    {
      $facet: {
        rows: [{ $skip: options.skip }, { $limit: options.limit }],
        total: [{ $count: "count" }],
      },
    },
  );
  const [result] = await OrderModel.aggregate<{ rows: CustomerRow[]; total: { count: number }[] }>(pipeline);
  return { rows: result?.rows ?? [], total: result?.total[0]?.count ?? 0 };
}
