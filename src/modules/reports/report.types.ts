import type { ExpenseCategory } from "@/modules/cash/cash.types";
import type { OrderType, PayMethod } from "@/modules/pickups/pickup.types";

/** Safe for browser and server code. Every amount is whole PKR. */
export interface Report {
  from: string;
  to: string;
  /** After discounts, paid or not. */
  sales: number;
  orders: number;
  cancelled: number;
  discounts: number;
  /** What the dishes sold cost to make, as far as known. */
  dishCost: number;
  /** Dishes sold without a known cost; the profit is too high by theirs. */
  uncosted: number;
  expenses: number;
  /** sales - dishCost - expenses */
  profit: number;
  /** Spent on stock. Not taken off the profit, because dishCost already covers what was used. */
  purchases: number;
  /** "" = paid before methods were recorded. */
  byMethod: { method: PayMethod | "" | "unpaid"; total: number }[];
  byType: { type: OrderType; orders: number; total: number }[];
  topDishes: { name: string; qty: number; total: number }[];
  byCategory: { category: ExpenseCategory; total: number }[];
  /** One entry for every day, also the quiet ones. */
  days: { date: string; sales: number; orders: number }[];
}
