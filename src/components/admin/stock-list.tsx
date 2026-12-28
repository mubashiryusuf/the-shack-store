"use client";

import { useState } from "react";
import { Boxes, Plus } from "lucide-react";
import { formatDateTime, formatPrice } from "@/lib/utils";
import { formatDay } from "@/modules/pickups/pickup.rules";
import { MOVE_LABELS, STOCK_UNITS, formatQty, isLow, type StockItemDTO, type StockMoveDTO, type StockUnit } from "@/modules/stock/stock.types";
import { apiClient } from "@/services/api-client";
import { ConfirmDialog } from "./confirm-dialog";
import { FormDialog, typed } from "./form-dialog";
import { Badge, Button, Card, Checkbox, EmptyState, Field, Input, Select, Skeleton, TableWrap, Td, Th, describedBy } from "./ui";
import { useApiErrorHandler } from "./use-api-error";
import { useSave } from "./use-save";

type Mode = "add" | "edit" | "purchase" | "count" | "out";
const BLANK = { name: "", unit: "piece" as StockUnit, qty: "", lowAt: "", cost: "", supplier: "", date: "", note: "", fromDrawer: false, out: "use" as "use" | "waste" };
const TITLES: Record<Mode, (name: string) => string> = {
  add: () => "Add to the stock list",
  edit: (n) => `Change ${n}`,
  purchase: (n) => `${n}: bought`,
  count: (n) => `${n}: count the shelf`,
  out: (n) => `${n}: used or thrown away`,
};

export function StockList({ items, today }: { items: StockItemDTO[]; today: string }) {
  const { save, saving, errors, clearErrors } = useSave();
  const handleError = useApiErrorHandler();
  const [dialog, setDialog] = useState<{ mode: Mode; item: StockItemDTO | null } | null>(null);
  const [f, setF] = useState(BLANK);
  const [history, setHistory] = useState<{ item: StockItemDTO; moves: StockMoveDTO[] | null } | null>(null);
  const [removing, setRemoving] = useState<StockItemDTO | null>(null);
  const set = (change: Partial<typeof BLANK>) => setF((now) => ({ ...now, ...change }));
  const mode = dialog?.mode;
  const item = dialog?.item ?? null;
  const unit = item?.unit ?? f.unit;

  function open(next: Mode, target: StockItemDTO | null = null) {
    clearErrors();
    setF({ ...BLANK, date: today, name: target?.name ?? "", lowAt: target ? String(target.lowAt) : "" });
    setDialog({ mode: next, item: target });
  }

  async function submit() {
    if (!dialog) return;
    const at = `/admin/stock/${item?.id}`;
    const qty = typed(f.qty);
    const ok =
      mode === "add"
        ? await save(() => apiClient.post("/admin/stock", { name: f.name, unit: f.unit, qty: qty ?? 0, lowAt: typed(f.lowAt) ?? 0 }), `${f.name.trim()} added.`)
        : mode === "edit"
          ? await save(() => apiClient.patch(at, { name: f.name, lowAt: typed(f.lowAt) ?? 0 }), "Saved.")
          : mode === "purchase"
            ? await save(() => apiClient.post(`${at}/moves`, { type: "purchase", qty, cost: typed(f.cost), supplier: f.supplier, date: f.date, fromDrawer: f.fromDrawer }), "Purchase added.")
            : await save(() => apiClient.post(`${at}/moves`, { type: mode === "count" ? "count" : f.out, qty, note: f.note }), "Stock updated.");
    if (ok) setDialog(null);
  }

  async function showHistory(target: StockItemDTO) {
    setHistory({ item: target, moves: null });
    try {
      const { data } = await apiClient.get<StockMoveDTO[]>(`/admin/stock/${target.id}/moves`);
      // Unless another item was opened, or it was closed, in the meantime.
      setHistory((h) => (h?.item.id === target.id ? { ...h, moves: data } : h));
    } catch (error) {
      handleError(error, "Could not load the history.");
      setHistory(null);
    }
  }

  const each = typed(f.qty) && typed(f.cost) ? (typed(f.cost) ?? 0) / (typed(f.qty) ?? 1) : null;

  return (
    <Card className="overflow-hidden">
      <div className="flex justify-end border-b border-neutral-200 p-3 sm:p-4">
        <Button onClick={() => open("add")}>
          <Plus className="size-4" aria-hidden="true" />
          Add item
        </Button>
      </div>
      {items.length === 0 ? (
        <EmptyState icon={<Boxes className="size-6" aria-hidden="true" />} title="Nothing on the stock list yet" description="Start with what you count: buns, patties, chicken pieces, boxes and drinks. Oil, sauce and spices can go on too." />
      ) : (
        <TableWrap label="Stock">
          <thead>
            <tr>
              <Th>Item</Th>
              <Th className="text-right">In stock</Th>
              <Th className="text-right">Warn at</Th>
              <Th className="text-right">Last price</Th>
              <Th><span className="sr-only">Actions</span></Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {items.map((i) => (
              <tr key={i.id} className="hover:bg-neutral-50">
                <Td className="min-w-36 font-medium text-neutral-900">
                  {i.name}
                  {i.qty < 0 ? <span className="block text-xs font-normal text-red-700">More sold than entered. Count it again.</span> : null}
                </Td>
                <Td className="text-right whitespace-nowrap tabular-nums">
                  <span className="text-base font-semibold text-neutral-900">{formatQty(i.qty, i.unit)}</span>
                  {isLow(i) ? <Badge tone={i.qty <= 0 ? "red" : "amber"} className="ml-2">{i.qty <= 0 ? "Out" : "Low"}</Badge> : null}
                </Td>
                <Td className="text-right whitespace-nowrap tabular-nums">{formatQty(i.lowAt, i.unit)}</Td>
                <Td className="text-right whitespace-nowrap tabular-nums">{i.unitCost === null ? "Not bought yet" : `${formatPrice(i.unitCost)} a ${i.unit}`}</Td>
                <Td>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button size="sm" aria-label={`Bought ${i.name}`} onClick={() => open("purchase", i)}>Bought</Button>
                    <Button size="sm" variant="outline" aria-label={`Count ${i.name}`} onClick={() => open("count", i)}>Count</Button>
                    <Button size="sm" variant="outline" aria-label={`Used or thrown away: ${i.name}`} onClick={() => open("out", i)}>Used</Button>
                    <Button size="sm" variant="ghost" aria-label={`History of ${i.name}`} onClick={() => void showHistory(i)}>History</Button>
                    <Button size="sm" variant="ghost" aria-label={`Change ${i.name}`} onClick={() => open("edit", i)}>Change</Button>
                    <Button size="sm" variant="ghost" aria-label={`Remove ${i.name}`} onClick={() => setRemoving(i)}>Remove</Button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      <FormDialog open={dialog !== null} title={mode ? TITLES[mode](item?.name ?? "") : ""} description={mode === "count" && item ? `The list says ${formatQty(item.qty, item.unit)}. Enter what is really there.` : undefined} confirmLabel="Save" loading={saving} onSubmit={() => void submit()} onCancel={() => setDialog(null)}>
        {mode === "add" || mode === "edit" ? (
          <Field id="stock-name" label="Name" error={errors.name} className={mode === "edit" ? "sm:col-span-2" : undefined}>
            <Input id="stock-name" value={f.name} maxLength={60} autoComplete="off" placeholder="Burger bun" invalid={!!errors.name} aria-describedby={describedBy("stock-name", errors.name)} onChange={(e) => set({ name: e.target.value })} />
          </Field>
        ) : null}
        {mode === "add" ? (
          <Field id="stock-unit" label="Counted in" error={errors.unit}>
            <Select id="stock-unit" value={f.unit} onChange={(e) => set({ unit: e.target.value as StockUnit })}>
              {STOCK_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </Select>
          </Field>
        ) : null}
        {mode === "out" ? (
          <Field id="stock-out" label="What happened" className="sm:col-span-2">
            <Select id="stock-out" value={f.out} onChange={(e) => set({ out: e.target.value as "use" | "waste" })}>
              <option value="use">Used in the kitchen</option>
              <option value="waste">Thrown away</option>
            </Select>
          </Field>
        ) : null}
        {mode && mode !== "edit" ? (
          <Field id="stock-qty" label={`${mode === "add" ? "In stock now" : mode === "count" ? "On the shelf" : "How much"} (${unit})`} error={errors.qty}>
            <Input id="stock-qty" inputMode="decimal" value={f.qty} autoComplete="off" invalid={!!errors.qty} aria-describedby={describedBy("stock-qty", errors.qty)} onChange={(e) => set({ qty: e.target.value })} />
          </Field>
        ) : null}
        {mode === "add" || mode === "edit" ? (
          <Field id="stock-low" label={`Warn me at (${unit})`} error={errors.lowAt} className={mode === "edit" ? "sm:col-span-2" : undefined}>
            <Input id="stock-low" inputMode="decimal" value={f.lowAt} autoComplete="off" invalid={!!errors.lowAt} aria-describedby={describedBy("stock-low", errors.lowAt)} onChange={(e) => set({ lowAt: e.target.value })} />
          </Field>
        ) : null}
        {mode === "purchase" ? (
          <>
            <Field id="stock-cost" label="Paid for all of it (Rs)" error={errors.cost} hint={each !== null ? `${formatPrice(each)} a ${unit}` : undefined}>
              <Input id="stock-cost" inputMode="numeric" value={f.cost} autoComplete="off" invalid={!!errors.cost} aria-describedby={describedBy("stock-cost", errors.cost, each !== null)} onChange={(e) => set({ cost: e.target.value })} />
            </Field>
            <Field id="stock-supplier" label="From (optional)">
              <Input id="stock-supplier" value={f.supplier} maxLength={80} autoComplete="off" placeholder="Bakery" onChange={(e) => set({ supplier: e.target.value })} />
            </Field>
            <Field id="stock-date" label="Day" error={errors.date}>
              <Input id="stock-date" type="date" max={today} value={f.date} invalid={!!errors.date} aria-describedby={describedBy("stock-date", errors.date)} onChange={(e) => set({ date: e.target.value })} />
            </Field>
            <Checkbox id="stock-drawer" className="sm:col-span-2" label="Paid with cash from the drawer" description="The day's closing then expects less cash." checked={f.fromDrawer} onChange={(e) => set({ fromDrawer: e.target.checked })} />
          </>
        ) : null}
        {mode === "count" || mode === "out" ? (
          <Field id="stock-note" label="Note (optional)" className={mode === "out" ? undefined : ""}>
            <Input id="stock-note" value={f.note} maxLength={200} autoComplete="off" onChange={(e) => set({ note: e.target.value })} />
          </Field>
        ) : null}
      </FormDialog>

      <ConfirmDialog open={history !== null} title={`History of ${history?.item.name ?? ""}`} description="The latest 60 changes." confirmLabel="Close" cancelLabel="Back" onConfirm={() => setHistory(null)} onCancel={() => setHistory(null)}>
        {history?.moves === null ? (
          <div className="space-y-2"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
        ) : history?.moves.length === 0 ? (
          <p className="text-sm text-neutral-600">Nothing yet.</p>
        ) : (
          <ul className="max-h-96 divide-y divide-neutral-100 overflow-y-auto" tabIndex={0} aria-label="Changes">
            {history?.moves?.map((m) => (
              <li key={m.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-neutral-900">{MOVE_LABELS[m.type]}{m.note ? <span className="font-normal text-neutral-600">, {m.note}</span> : null}</p>
                  <p className="text-xs text-neutral-600">
                    {m.type === "purchase" ? `${formatDay(m.date, "short")}, ${formatPrice(m.cost)}${m.supplier ? `, ${m.supplier}` : ""}` : formatDateTime(m.createdAt)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-semibold text-neutral-900 tabular-nums">{m.qty > 0 ? "+" : ""}{formatQty(m.qty, history.item.unit)}</span>
                  {m.type === "purchase" ? (
                    <Button size="sm" variant="ghost" disabled={saving} aria-label={`Undo this purchase of ${formatQty(m.qty, history.item.unit)}`} onClick={async () => { if (await save(() => apiClient.delete(`/admin/stock/moves/${m.id}`), "Purchase removed.")) setHistory(null); }}>
                      Undo
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={removing !== null}
        destructive
        title={`Remove ${removing?.name}?`}
        description="It leaves the stock list and every menu item that uses it. What you paid for it stays in the reports."
        confirmLabel="Remove"
        loading={saving}
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing && (await save(() => apiClient.delete(`/admin/stock/${removing.id}`), `${removing.name} removed.`))) setRemoving(null);
        }}
      />
    </Card>
  );
}
