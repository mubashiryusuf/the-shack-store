/** Safe for browser and server code. */
export const EXPENSE_CATEGORIES = ["rent", "electricity", "gas", "salary", "repairs", "advertising", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const EXPENSE_LABELS: Record<ExpenseCategory, string> = {
  rent: "Rent",
  electricity: "Electricity",
  gas: "Gas",
  salary: "Salary",
  repairs: "Repairs",
  advertising: "Advertising",
  other: "Other",
};

export interface ExpenseDTO {
  id: string;
  date: string;
  category: ExpenseCategory;
  amount: number;
  note: string;
  fromDrawer: boolean;
}

/** One day's cash. Everything in whole PKR. */
export interface CashDay {
  date: string;
  /** In the drawer before the first sale. null = not entered. */
  opening: number | null;
  sales: number;
  refunds: number;
  expenses: number;
  purchases: number;
  /** What should be in the drawer now. */
  expected: number;
  /** null until the drawer has been counted. */
  closed: { counted: number; expected: number; note: string; at: string } | null;
}

export interface ClosingRow {
  date: string;
  expected: number;
  counted: number;
  note: string;
}
