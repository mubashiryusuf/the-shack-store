"use client";

import { useState, type FormEvent } from "react";
import { Plus, Receipt } from "lucide-react";
import { cn, formatDateTime, formatPrice } from "@/lib/utils";
import { EXPENSE_CATEGORIES, EXPENSE_LABELS, type CashDay, type ClosingRow, type ExpenseCategory, type ExpenseDTO } from "@/modules/cash/cash.types";
import { formatDay } from "@/modules/pickups/pickup.rules";
import { apiClient } from "@/services/api-client";
import { ConfirmDialog } from "./confirm-dialog";
import { FormDialog, typed } from "./form-dialog";
import { Badge, Button, Card, CardBody, CardHeader, Checkbox, EmptyState, Field, Input, Select, TableWrap, Td, Th, describedBy } from "./ui";
import { useSave } from "./use-save";

function Difference({ amount }: { amount: number }) {
  return <Badge tone={amount === 0 ? "emerald" : amount < 0 ? "red" : "amber"}>{amount === 0 ? "Matches" : `${formatPrice(Math.abs(amount))} ${amount < 0 ? "short" : "over"}`}</Badge>;
}

/** The day's drawer: what it started with, what should be in it, and what is. Remount per day. */
export function ClosingCard({ day, suggestion, earlier }: { day: CashDay; suggestion: number | null; earlier: ClosingRow[] }) {
  const start = useSave();
  const close = useSave();
  const [opening, setOpening] = useState(day.opening !== null ? String(day.opening) : suggestion !== null ? String(suggestion) : "");
  const [counted, setCounted] = useState(day.closed ? String(day.closed.counted) : "");
  const [note, setNote] = useState(day.closed?.note ?? "");
  const n = typed(counted);
  const rows: [string, number][] = [
    ["Started with", day.opening ?? 0],
    ["Cash sales", day.sales],
    ["Cash given back", -day.refunds],
    ["Expenses from the drawer", -day.expenses],
    ["Stock bought from the drawer", -day.purchases],
  ];
  const openingError = start.errors.opening ?? close.errors.opening;

  return (
    <Card className="overflow-hidden">
      <CardHeader title="Cash drawer" description={formatDay(day.date)} actions={day.closed ? <Difference amount={day.closed.counted - day.closed.expected} /> : null} />
      <CardBody className="space-y-5">
        <form
          noValidate
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void start.save(() => apiClient.put("/admin/closing", { date: day.date, opening: typed(opening) }), "Starting cash saved.");
          }}
        >
          <Field id="opening" label="Cash at the start of the day (Rs)" error={openingError} hint={day.opening === null && suggestion !== null ? "Filled in from the last count. Check it and save." : undefined}>
            <div className="flex gap-2">
              <Input id="opening" inputMode="numeric" autoComplete="off" value={opening} invalid={!!openingError} aria-describedby={describedBy("opening", openingError, day.opening === null && suggestion !== null)} onChange={(e) => setOpening(e.target.value)} />
              <Button type="submit" variant={day.opening === null ? "primary" : "outline"} loading={start.saving}>Save</Button>
            </div>
          </Field>
        </form>

        <dl className="space-y-1.5 text-sm tabular-nums">
          {rows.map(([label, amount]) => (
            <div key={label} className="flex justify-between gap-3 text-neutral-600">
              <dt>{label}</dt>
              <dd>{amount < 0 ? "- " : ""}{formatPrice(Math.abs(amount))}</dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-3 border-t border-neutral-200 pt-2 text-neutral-900">
            <dt className="font-medium">Should be in the drawer</dt>
            <dd className="text-2xl font-semibold">{formatPrice(day.expected)}</dd>
          </div>
        </dl>

        <form
          noValidate
          className="grid gap-4 border-t border-neutral-200 pt-5"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void close.save(() => apiClient.post("/admin/closing", { date: day.date, counted: n, note }), "Day closed.");
          }}
        >
          <Field id="counted" label="Cash you counted (Rs)" error={close.errors.counted} aside={n !== undefined && day.opening !== null ? <span aria-live="polite"><Difference amount={n - day.expected} /></span> : null}>
            <Input id="counted" inputMode="numeric" autoComplete="off" value={counted} invalid={!!close.errors.counted} aria-describedby={describedBy("counted", close.errors.counted)} onChange={(e) => setCounted(e.target.value)} />
          </Field>
          <Field id="closing-note" label="Note (optional)">
            <Input id="closing-note" value={note} maxLength={200} autoComplete="off" onChange={(e) => setNote(e.target.value)} />
          </Field>
          <Button type="submit" loading={close.saving} className="h-11">{day.closed ? "Save the new count" : "Close the day"}</Button>
          {day.closed ? (
            <p className="text-xs text-neutral-600">
              Closed {formatDateTime(day.closed.at)} with {formatPrice(day.closed.counted)}; {formatPrice(day.closed.expected)} was expected.
              {day.closed.expected !== day.expected ? " Something has changed since, so count again." : ""}
            </p>
          ) : null}
        </form>
      </CardBody>
      {earlier.length > 0 ? (
        <TableWrap label="Earlier days" className="border-t border-neutral-200">
          <thead>
            <tr><Th>Earlier days</Th><Th className="text-right">Expected</Th><Th className="text-right">Counted</Th><Th><span className="sr-only">Difference</span></Th></tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 tabular-nums">
            {earlier.map((c) => (
              <tr key={c.date}>
                <Td className="whitespace-nowrap">{formatDay(c.date, "short")}{c.note ? <span className="block max-w-48 text-xs whitespace-normal text-neutral-600">{c.note}</span> : null}</Td>
                <Td className="text-right whitespace-nowrap">{formatPrice(c.expected)}</Td>
                <Td className="text-right whitespace-nowrap">{formatPrice(c.counted)}</Td>
                <Td className="text-right"><Difference amount={c.counted - c.expected} /></Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      ) : null}
    </Card>
  );
}

export function ExpensesCard({ expenses, month, date, today, className }: { expenses: ExpenseDTO[]; month: string; date: string; today: string; className?: string }) {
  const { save, saving, errors, clearErrors } = useSave();
  const blank = { date, category: "" as ExpenseCategory | "", amount: "", note: "", fromDrawer: false };
  const [form, setForm] = useState<typeof blank | null>(null);
  const [removing, setRemoving] = useState<ExpenseDTO | null>(null);
  const f = form ?? blank;
  const set = (change: Partial<typeof blank>) => setForm({ ...f, ...change });

  async function add() {
    if (await save(() => apiClient.post("/admin/expenses", { ...f, amount: typed(f.amount) }), "Expense added.")) setForm(null);
  }

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader
        title="Expenses"
        description={`${month}: ${formatPrice(expenses.reduce((n, e) => n + e.amount, 0))}`}
        actions={
          <Button size="sm" onClick={() => { clearErrors(); setForm(blank); }}>
            <Plus className="size-4" aria-hidden="true" />
            Add expense
          </Button>
        }
      />
      {expenses.length === 0 ? (
        <EmptyState icon={<Receipt className="size-6" aria-hidden="true" />} title="No expenses this month" description="Add rent, electricity, gas and salaries here. Food you buy goes in Stock, so it isn't counted twice." />
      ) : (
        <TableWrap label="Expenses">
          <thead>
            <tr><Th>Day</Th><Th>For</Th><Th className="text-right">Amount</Th><Th><span className="sr-only">Actions</span></Th></tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {expenses.map((e) => (
              <tr key={e.id}>
                <Td className="whitespace-nowrap">{formatDay(e.date, "short")}</Td>
                <Td>
                  <span className="font-medium text-neutral-900">{EXPENSE_LABELS[e.category]}</span>
                  {e.note ? <span className="block text-xs text-neutral-600">{e.note}</span> : null}
                  {e.fromDrawer ? <span className="block text-xs text-neutral-600">Cash from the drawer</span> : null}
                </Td>
                <Td className="text-right font-semibold whitespace-nowrap text-neutral-900 tabular-nums">{formatPrice(e.amount)}</Td>
                <Td className="text-right">
                  <Button size="sm" variant="ghost" aria-label={`Delete ${EXPENSE_LABELS[e.category]}, ${formatPrice(e.amount)}`} onClick={() => setRemoving(e)}>Delete</Button>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <FormDialog open={form !== null} title="Add an expense" description="Food and packaging go in Stock instead, so they aren't counted twice." confirmLabel="Add expense" loading={saving} onSubmit={() => void add()} onCancel={() => setForm(null)}>
        <Field id="expense-category" label="For" error={errors.category}>
          <Select id="expense-category" value={f.category} invalid={!!errors.category} aria-describedby={describedBy("expense-category", errors.category)} onChange={(e) => set({ category: e.target.value as ExpenseCategory })}>
            <option value="">Choose</option>
            {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{EXPENSE_LABELS[c]}</option>)}
          </Select>
        </Field>
        <Field id="expense-amount" label="Amount (Rs)" error={errors.amount}>
          <Input id="expense-amount" inputMode="numeric" autoComplete="off" value={f.amount} invalid={!!errors.amount} aria-describedby={describedBy("expense-amount", errors.amount)} onChange={(e) => set({ amount: e.target.value })} />
        </Field>
        <Field id="expense-date" label="Day" error={errors.date}>
          <Input id="expense-date" type="date" max={today} value={f.date} invalid={!!errors.date} aria-describedby={describedBy("expense-date", errors.date)} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        <Field id="expense-note" label="Note (optional)">
          <Input id="expense-note" value={f.note} maxLength={200} autoComplete="off" onChange={(e) => set({ note: e.target.value })} />
        </Field>
        <Checkbox id="expense-drawer" className="sm:col-span-2" label="Paid with cash from the drawer" description="The day's closing then expects less cash." checked={f.fromDrawer} onChange={(e) => set({ fromDrawer: e.target.checked })} />
      </FormDialog>
      <ConfirmDialog
        open={removing !== null}
        destructive
        title={removing ? `Delete ${EXPENSE_LABELS[removing.category]}, ${formatPrice(removing.amount)}?` : ""}
        description="This can't be undone."
        confirmLabel="Delete expense"
        loading={saving}
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing && (await save(() => apiClient.delete(`/admin/expenses/${removing.id}`), "Expense deleted."))) setRemoving(null);
        }}
      />
    </Card>
  );
}
