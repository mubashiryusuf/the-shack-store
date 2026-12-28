import { Schema, model, models, type Model, type Types } from "mongoose";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "./cash.types";

export interface ExpenseDoc {
  _id: Types.ObjectId;
  date: string;
  category: ExpenseCategory;
  amount: number;
  note: string;
  fromDrawer: boolean;
}
const expenseSchema = new Schema<ExpenseDoc>(
  {
    date: { type: String, required: true },
    category: { type: String, enum: EXPENSE_CATEGORIES, required: true },
    amount: { type: Number, required: true, min: 1 },
    note: { type: String, default: "", maxlength: 200 },
    fromDrawer: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "expenses" },
);
expenseSchema.index({ date: -1 });

/** _id is the trading day, so a day has one drawer. */
export interface CashDayDoc {
  _id: string;
  opening: number | null;
  counted: number | null;
  /** What the drawer should have held when it was counted. */
  expected: number;
  note: string;
  closedAt: Date | null;
}
const cashDaySchema = new Schema<CashDayDoc>(
  {
    _id: { type: String, required: true },
    opening: { type: Number, default: null },
    counted: { type: Number, default: null },
    expected: { type: Number, default: 0 },
    note: { type: String, default: "", maxlength: 200 },
    closedAt: { type: Date, default: null },
  },
  { collection: "cashDays" },
);

export const ExpenseModel: Model<ExpenseDoc> = (models.Expense as Model<ExpenseDoc>) || model<ExpenseDoc>("Expense", expenseSchema);
export const CashDayModel: Model<CashDayDoc> = (models.CashDay as Model<CashDayDoc>) || model<CashDayDoc>("CashDay", cashDaySchema);
