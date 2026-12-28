import { notFound } from "@/lib/errors";
import { connectToDatabase } from "@/lib/mongodb";
import { fieldError, objectIdSchema, parseOrThrow } from "@/lib/validations";
import { sumCash } from "@/modules/pickups/pickup.repository";
import { tradingNow } from "@/modules/pickups/pickup.rules";
import { sumPurchases } from "@/modules/stock/stock.service";
import { CashDayModel, ExpenseModel, type CashDayDoc, type ExpenseDoc } from "./cash.model";
import type { CashDay, ClosingRow, ExpenseDTO } from "./cash.types";
import { closingSchema, expenseSchema, openingSchema } from "./cash.validation";

const toExpense = (e: ExpenseDoc): ExpenseDTO => ({ id: String(e._id), date: e.date, category: e.category, amount: e.amount, note: e.note, fromDrawer: e.fromDrawer });

function notLater(date: string, now: Date): void {
  if (date > tradingNow(now).date) throw fieldError("date", "Choose today or an earlier day.");
}

export async function listExpenses(from: string, to: string): Promise<ExpenseDTO[]> {
  await connectToDatabase();
  return (await ExpenseModel.find({ date: { $gte: from, $lte: to } }).sort({ date: -1, createdAt: -1 }).lean<ExpenseDoc[]>()).map(toExpense);
}

export async function addExpense(input: unknown, now = new Date()): Promise<ExpenseDTO> {
  const data = parseOrThrow(expenseSchema, input);
  notLater(data.date, now);
  await connectToDatabase();
  return toExpense((await ExpenseModel.create(data)).toObject<ExpenseDoc>());
}

export async function deleteExpense(id: string): Promise<void> {
  const parsed = objectIdSchema.safeParse(id);
  await connectToDatabase();
  if (!parsed.success || (await ExpenseModel.deleteOne({ _id: parsed.data })).deletedCount === 0) throw notFound("Expense");
}

export async function getCashDay(date: string): Promise<CashDay> {
  await connectToDatabase();
  const [day, cash, expenses, purchases] = await Promise.all([CashDayModel.findById(date).lean<CashDayDoc>(), sumCash(date), listExpenses(date, date), sumPurchases(date, date)]);
  const spent = expenses.filter((e) => e.fromDrawer).reduce((n, e) => n + e.amount, 0);
  return {
    date,
    opening: day?.opening ?? null,
    sales: cash.sales,
    refunds: cash.refunds,
    expenses: spent,
    purchases: purchases.fromDrawer,
    expected: (day?.opening ?? 0) + cash.sales - cash.refunds - spent - purchases.fromDrawer,
    closed: day?.counted != null ? { counted: day.counted, expected: day.expected, note: day.note, at: new Date(day.closedAt ?? 0).toISOString() } : null,
  };
}

export async function setOpening(input: unknown, now = new Date()): Promise<CashDay> {
  const { date, opening } = parseOrThrow(openingSchema, input);
  notLater(date, now);
  await connectToDatabase();
  await CashDayModel.updateOne({ _id: date }, { $set: { opening } }, { upsert: true });
  return getCashDay(date);
}

/** Counts the drawer. Doing it again replaces the earlier count and works the difference out afresh. */
export async function closeDay(input: unknown, now = new Date()): Promise<CashDay> {
  const { date, counted, note } = parseOrThrow(closingSchema, input);
  notLater(date, now);
  const { opening, expected } = await getCashDay(date);
  if (opening === null) throw fieldError("opening", "Enter the cash you started the day with first.");
  await CashDayModel.updateOne({ _id: date }, { $set: { counted, note, expected, closedAt: now } });
  return getCashDay(date);
}

/** The latest counted days before `date`. The first one's cash is a good guess for the next opening. */
export async function recentClosings(date: string, limit = 14): Promise<ClosingRow[]> {
  await connectToDatabase();
  const days = await CashDayModel.find({ _id: { $lt: date }, counted: { $ne: null } }).sort({ _id: -1 }).limit(limit).lean<CashDayDoc[]>();
  return days.map((d) => ({ date: d._id, expected: d.expected, counted: d.counted ?? 0, note: d.note }));
}
