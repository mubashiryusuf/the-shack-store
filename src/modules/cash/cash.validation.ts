import { z } from "zod";
import { safeText } from "@/lib/validations";
import { isCalendarDate } from "@/modules/pickups/pickup.rules";
import { EXPENSE_CATEGORIES } from "./cash.types";

const pkr = z.number("Enter an amount").int("Use whole rupees").min(0, "Can't be below 0").max(100_000_000);
const date = z.string("Choose a date").refine(isCalendarDate, "Choose a date");

export const expenseSchema = z.object({
  date,
  category: z.enum(EXPENSE_CATEGORIES, "Choose what it was for"),
  amount: pkr.min(1, "Enter more than 0"),
  note: safeText(200).optional().default(""),
  fromDrawer: z.boolean().optional().default(false),
});
export type ExpenseInput = z.input<typeof expenseSchema>;

export const openingSchema = z.object({ date, opening: pkr });
export const closingSchema = z.object({ date, counted: pkr, note: safeText(200).optional().default("") });
