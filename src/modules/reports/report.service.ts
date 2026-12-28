import { STORE_TIMEZONE } from "@/lib/utils";
import { listExpenses } from "@/modules/cash/cash.service";
import type { ExpenseDTO } from "@/modules/cash/cash.types";
import type { PickupDoc } from "@/modules/pickups/pickup.model";
import { findPickupsBetween } from "@/modules/pickups/pickup.repository";
import { addDays, formatTime, isCalendarDate, tradingNow } from "@/modules/pickups/pickup.rules";
import { ORDER_TYPES, ORDER_TYPE_LABELS, PAY_METHOD_LABELS, PICKUP_SOURCE_LABELS, isPaid, isSale, statusLabel } from "@/modules/pickups/pickup.types";
import { sumPurchases } from "@/modules/stock/stock.service";
import type { Report } from "./report.types";

const MAX_DAYS = 366;

/** Days from the address bar, made safe: real dates, in order, a year at most. Today when missing. */
export function reportRange(query: { from?: unknown; to?: unknown }, now = new Date()): { from: string; to: string } {
  const today = tradingNow(now).date;
  const day = (v: unknown) => (typeof v === "string" && isCalendarDate(v) ? v : null);
  const a = day(query.from) ?? day(query.to) ?? today;
  const b = day(query.to) ?? (a > today ? a : today);
  const [from, to] = a <= b ? [a, b] : [b, a];
  const last = addDays(from, MAX_DAYS - 1);
  return { from, to: to > last ? last : to };
}

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;

/** Adds up `amount` per key, biggest first. */
function totals<T, K extends string>(rows: T[], key: (r: T) => K, amount: (r: T) => number): { key: K; count: number; total: number }[] {
  const map = new Map<K, { key: K; count: number; total: number }>();
  for (const r of rows) {
    const row = map.get(key(r)) ?? { key: key(r), count: 0, total: 0 };
    row.count++;
    row.total += amount(r);
    map.set(row.key, row);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

type Sold = Pick<PickupDoc, "date" | "status" | "paid" | "payMethod" | "type" | "total" | "discount" | "items">;

export function summarize(from: string, to: string, all: Sold[], expenses: ExpenseDTO[], purchases: number): Report {
  const sold = all.filter(isSale);
  const sum = <T,>(rows: T[], n: (r: T) => number) => rows.reduce((t, r) => t + n(r), 0);
  const lines = sold.flatMap((o) => o.items);
  const sales = sum(sold, (o) => o.total);
  const dishCost = sum(lines, (l) => (l.cost ?? 0) * l.qty);
  const spent = sum(expenses, (e) => e.amount);
  const perDay = new Map(totals(sold, (o) => o.date, (o) => o.total).map((d) => [d.key, d]));
  const dishes = new Map<string, { name: string; qty: number; total: number }>();
  for (const l of lines) {
    const d = dishes.get(l.name) ?? { name: l.name, qty: 0, total: 0 };
    d.qty += l.qty;
    d.total += l.qty * l.price;
    dishes.set(l.name, d);
  }
  return {
    from,
    to,
    sales,
    orders: sold.length,
    cancelled: all.length - sold.length,
    discounts: sum(sold, (o) => o.discount ?? 0),
    dishCost,
    uncosted: sum(lines.filter((l) => l.cost == null), (l) => l.qty),
    expenses: spent,
    profit: sales - dishCost - spent,
    purchases,
    byMethod: totals(sold, (o) => (isPaid(o) ? (o.payMethod ?? "") : "unpaid"), (o) => o.total).map((r) => ({ method: r.key, total: r.total })),
    byType: ORDER_TYPES.map((type) => {
      const rows = sold.filter((o) => (o.type ?? "takeaway") === type);
      return { type, orders: rows.length, total: sum(rows, (o) => o.total) };
    }),
    topDishes: [...dishes.values()].sort((a, b) => b.qty - a.qty || b.total - a.total).slice(0, 10),
    byCategory: totals(expenses, (e) => e.category, (e) => e.amount).map((r) => ({ category: r.key, total: r.total })),
    days: Array.from({ length: daysBetween(from, to) }, (_, i) => {
      const date = addDays(from, i);
      return { date, sales: perDay.get(date)?.total ?? 0, orders: perDay.get(date)?.count ?? 0 };
    }),
  };
}

export async function getReport(from: string, to: string): Promise<Report> {
  const [orders, expenses, purchases] = await Promise.all([findPickupsBetween(from, to), listExpenses(from, to), sumPurchases(from, to)]);
  return summarize(from, to, orders, expenses, purchases.total);
}

/** Quotes a cell, and stops Excel running text a customer typed as a formula. */
export function csvCell(value: string | number): string {
  if (typeof value === "number") return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Every order in the period, one per row, for Excel. */
export async function exportOrders(from: string, to: string): Promise<string> {
  const head = ["Date", "Time", "Order", "Status", "Type", "Taken", "Customer", "Phone", "Address", "Items", "Subtotal", "Discount", "Discount reason", "Total", "Payment", "Food cost", "Added at"];
  const added = new Intl.DateTimeFormat("en-GB", { timeZone: STORE_TIMEZONE, dateStyle: "short", timeStyle: "short" });
  const rows = (await findPickupsBetween(from, to)).map((o) => {
    const type = o.type ?? "takeaway";
    return [
      o.date,
      formatTime(o.time),
      o.reference,
      statusLabel(type, o.status),
      ORDER_TYPE_LABELS[type],
      PICKUP_SOURCE_LABELS[o.source ?? "website"],
      o.name,
      // The space keeps Excel from dropping the first 0.
      o.phone ? `${o.phone.slice(0, 4)} ${o.phone.slice(4)}` : "",
      o.address ?? "",
      o.items.map((i) => `${i.qty} x ${i.name}`).join("; "),
      o.subtotal ?? o.total,
      o.discount ?? 0,
      o.discountLabel ?? "",
      o.total,
      !isSale(o) ? "" : !isPaid(o) ? "Not paid" : o.payMethod ? PAY_METHOD_LABELS[o.payMethod] : "Paid",
      o.items.reduce((n, i) => n + (i.cost ?? 0) * i.qty, 0),
      added.format(new Date(o.createdAt)),
    ];
  });
  // The mark at the start tells Excel the file is UTF-8.
  return `\uFEFF${[head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
