"use client";

import { ONLINE_CHECKOUT } from "@/content/business";
import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Layers, Plus, Trash2, Wand2 } from "lucide-react";
import type { ProductDTO } from "@/modules/products/product.types";
import { effectivePrice } from "@/modules/products/product.types";
import { formatPrice } from "@/lib/utils";
import { Button, Card, CardBody, CardHeader, Input } from "./ui";

/* ───────────────────────── Types & helpers ───────────────────────── */

export interface ValueRow {
  key: string;
  label: string;
  description: string;
}
export interface GroupRow {
  key: string;
  name: string;
  values: ValueRow[];
}
/** One sellable combination (e.g. Large + Extra cheese). `comboKeys` are the ValueRow keys, one per group. */
export interface VariantRow {
  key: string;
  /** Internal ID; empty for new combinations (the server generates one). */
  sku: string;
  comboKeys: string[];
  price: string;
  salePrice: string;
  costPrice: string;
  stock: string;
  isActive: boolean;
}

const MAX_GROUPS = 3;
const MAX_VALUES = 12;
const MAX_COMBOS = 60;

function toNumber(value: string): number | null {
  const t = value.trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : Number.NaN;
}

function cartesian(groups: GroupRow[]): string[][] {
  return groups.reduce<string[][]>(
    (acc, g) => acc.flatMap((combo) => g.values.map((v) => [...combo, v.key])),
    [[]],
  );
}

/**
 * Rebuild the combination rows after the groups change: existing combinations
 * keep their prices/stock/ID, new ones start from `defaults`, removed ones go.
 */
export function syncCombos(groups: GroupRow[], rows: VariantRow[], newKey: () => string, defaults: Partial<VariantRow>): VariantRow[] {
  if (groups.length === 0 || groups.some((g) => g.values.length === 0)) return [];
  const byCombo = new Map(rows.map((r) => [r.comboKeys.join("|"), r]));
  return cartesian(groups)
    .slice(0, MAX_COMBOS)
    .map((combo) => {
      const exact = byCombo.get(combo.join("|"));
      if (exact) return exact;
      return {
        key: newKey(),
        sku: "",
        comboKeys: combo,
        price: defaults.price ?? "",
        salePrice: defaults.salePrice ?? "",
        costPrice: defaults.costPrice ?? "",
        stock: defaults.stock ?? "0",
        isActive: true,
      };
    });
}

/** When a group is added, existing combinations take its first value so their prices carry over. */
export function extendRows(rows: VariantRow[], group: GroupRow): VariantRow[] {
  const first = group.values[0]?.key;
  return first ? rows.map((r) => ({ ...r, comboKeys: [...r.comboKeys, first] })) : rows;
}

/** Load groups + rows from a saved product. Older products (flat variants, no groups) become one "Option" group. */
export function optionsFromProduct(product: ProductDTO | undefined, newKey: () => string): { groups: GroupRow[]; rows: VariantRow[] } {
  if (!product) return { groups: [], rows: [] };
  if (product.variants.length === 0) {
    if (product.optionGroups.length === 0) return { groups: [], rows: [] };
    // Groups saved without combinations: rebuild the price table from the product's price so it can be fixed.
    const groups: GroupRow[] = product.optionGroups.map((g) => ({
      key: newKey(),
      name: g.name,
      values: g.values.map((v) => ({ key: newKey(), label: v.label, description: v.description })),
    }));
    const rows = syncCombos(groups, [], newKey, {
      price: String(product.price),
      salePrice: product.salePrice != null ? String(product.salePrice) : "",
      costPrice: product.costPrice != null ? String(product.costPrice) : "",
      stock: String(product.stock || 0),
    });
    return { groups, rows };
  }
  const sourceGroups =
    product.optionGroups.length > 0
      ? product.optionGroups
      : [{ name: "Option", values: product.variants.map((v) => ({ label: v.name, description: "" })) }];
  const groups: GroupRow[] = sourceGroups.map((g) => ({
    key: newKey(),
    name: g.name,
    values: g.values.map((v) => ({ key: newKey(), label: v.label, description: v.description })),
  }));
  const rows: VariantRow[] = product.variants.map((v) => {
    const opts = product.optionGroups.length > 0 ? v.options : [{ group: "Option", value: v.name }];
    const comboKeys = groups.map((g) => g.values.find((val) => val.label === opts.find((o) => o.group === g.name)?.value)?.key ?? "");
    return {
      key: newKey(),
      sku: v.sku,
      comboKeys,
      price: String(v.price),
      salePrice: v.salePrice != null ? String(v.salePrice) : "",
      costPrice: v.costPrice != null ? String(v.costPrice) : "",
      stock: String(v.stock),
      isActive: v.isActive,
    };
  });
  return { groups, rows };
}

export function comboLabel(groups: GroupRow[], row: VariantRow): string {
  return row.comboKeys
    .map((k, i) => groups[i]?.values.find((v) => v.key === k)?.label || "?")
    .join(" · ");
}

/**
 * Drop half-filled input before saving: blank values, unnamed empty groups, and
 * unticked combinations without a price (they simply aren't offered).
 */
export function cleanOptions(groups: GroupRow[], rows: VariantRow[]): { groups: GroupRow[]; rows: VariantRow[] } {
  const cleanedGroups = groups
    .map((g) => ({ ...g, values: g.values.filter((v) => v.label.trim() !== "" || v.description.trim() !== "") }))
    .filter((g) => g.name.trim() !== "" || g.values.length > 0);
  if (cleanedGroups.length === 0) return { groups: [], rows: [] };
  const valueKeys = cleanedGroups.map((g) => new Set(g.values.map((v) => v.key)));
  const keptGroupIdx = groups.map((g) => cleanedGroups.findIndex((c) => c.key === g.key));
  const cleanedRows = rows
    .map((r) => ({ ...r, comboKeys: r.comboKeys.filter((_, i) => keptGroupIdx[i] !== -1) }))
    .filter((r) => r.comboKeys.length === cleanedGroups.length && r.comboKeys.every((k, i) => valueKeys[i].has(k)))
    .filter((r) => {
      const price = toNumber(r.price);
      return r.isActive || (price !== null && Number.isFinite(price) && price > 0);
    });
  return { groups: cleanedGroups, rows: cleanedRows };
}

/** API payload for option groups and variants. */
export function optionsPayload(groups: GroupRow[], rows: VariantRow[]) {
  const optionGroups = groups.map((g) => ({
    name: g.name.trim(),
    values: g.values.map((v) => ({ label: v.label.trim(), description: v.description.trim() })),
  }));
  const variants = rows.map((r) => ({
    sku: r.sku || undefined,
    options: r.comboKeys.map((k, i) => ({
      group: groups[i]?.name.trim() ?? "",
      value: groups[i]?.values.find((v) => v.key === k)?.label.trim() ?? "",
    })),
    price: toNumber(r.price) ?? 0,
    salePrice: toNumber(r.salePrice),
    costPrice: toNumber(r.costPrice),
    stock: toNumber(r.stock) ?? 0,
    isActive: r.isActive,
  }));
  return { optionGroups, variants };
}

/* ───────────────────────── Editor ───────────────────────── */

const PRESETS: { label: string; group: Omit<GroupRow, "key" | "values"> & { values: Omit<ValueRow, "key">[] } }[] = [
  { label: "Size", group: { name: "Size", values: [{ label: "Small", description: "" }, { label: "Medium", description: "" }, { label: "Large", description: "" }] } },
  { label: "Pieces", group: { name: "Pieces", values: [{ label: "5 pieces", description: "" }, { label: "8 pieces", description: "" }] } },
  { label: "Flavour", group: { name: "Flavour", values: [{ label: "Tikka", description: "" }, { label: "Fajita", description: "" }] } },
];

export function ProductOptionsEditor({
  groups,
  rows,
  onChange,
  basePrice,
  error,
  groupErrors = {},
  rowErrors = {},
}: {
  groups: GroupRow[];
  rows: VariantRow[];
  onChange: (groups: GroupRow[], rows: VariantRow[]) => void;
  /** Defaults for new combinations (the product's simple price/cost). */
  basePrice: { price: string; salePrice: string; costPrice: string };
  error?: string;
  /** Errors keyed by group key ("name") or value key ("label"/"description"). */
  groupErrors?: Record<string, string>;
  /** Errors keyed by row key, then field (price, salePrice, costPrice, stock). */
  rowErrors?: Record<string, Partial<Record<"price" | "salePrice" | "costPrice" | "stock" | "options", string>>>;
}) {
  const seq = useRef(0);
  // Keys only need to be unique within this form; a random prefix avoids clashing with keys from loading.
  const [prefix] = useState(() => Math.random().toString(36).slice(2, 8));
  const newKey = () => `opt-${prefix}-${++seq.current}`;
  const [bulk, setBulk] = useState({ price: "", salePrice: "", costPrice: "", stock: "" });

  const defaults = { price: rows[0]?.price ?? basePrice.price, salePrice: "", costPrice: rows[0]?.costPrice ?? basePrice.costPrice, stock: ONLINE_CHECKOUT ? "0" : "1000" }; // cooked to order
  const apply = (nextGroups: GroupRow[], nextRows = rows) => onChange(nextGroups, syncCombos(nextGroups, nextRows, newKey, defaults));
  const setGroup = (gi: number, patch: Partial<GroupRow>) => apply(groups.map((g, i) => (i === gi ? { ...g, ...patch } : g)));
  const setValue = (gi: number, vi: number, patch: Partial<ValueRow>) =>
    setGroup(gi, { values: groups[gi].values.map((v, i) => (i === vi ? { ...v, ...patch } : v)) });
  const moveValue = (gi: number, vi: number, dir: -1 | 1) => {
    const values = [...groups[gi].values];
    const t = vi + dir;
    if (t < 0 || t >= values.length) return;
    [values[vi], values[t]] = [values[t], values[vi]];
    setGroup(gi, { values });
  };
  const setRow = (ri: number, patch: Partial<VariantRow>) => onChange(groups, rows.map((r, i) => (i === ri ? { ...r, ...patch } : r)));

  // Rows ordered like the price table: by first group, then second…
  const order = (r: VariantRow) => r.comboKeys.map((k, i) => groups[i]?.values.findIndex((v) => v.key === k) ?? 0);
  const sorted = rows
    .map((r, index) => ({ r, index }))
    .sort((a, b) => {
      const oa = order(a.r);
      const ob = order(b.r);
      for (let i = 0; i < oa.length; i++) if (oa[i] !== ob[i]) return oa[i] - ob[i];
      return 0;
    });
  const comboCount = groups.reduce((n, g) => n * Math.max(1, g.values.length), groups.length ? 1 : 0);

  return (
    <Card>
      <CardHeader
        title="Sizes and prices"
        description="Optional. Add a size, number of pieces or flavour. Each one gets its own price, and customers pick one when they add the dish."
      />
      <CardBody className="space-y-6">
        {groups.length === 0 ? (
          <div className="rounded-md border border-dashed border-neutral-300 bg-neutral-50 px-4 py-5 text-sm text-neutral-600">
            <p className="font-medium text-neutral-900">This dish has a single price.</p>
            <p className="mt-1">Add a group if customers can choose a size or flavour.</p>
          </div>
        ) : null}

        {groups.map((g, gi) => (
          <fieldset key={g.key} className="rounded-lg border border-neutral-200 p-3 sm:p-4">
            <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-neutral-500">Option group {gi + 1}</legend>
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-full min-w-0 sm:w-auto sm:min-w-48 sm:flex-1">
                <label htmlFor={`${g.key}-name`} className="mb-1 block text-xs font-medium text-neutral-600">
                  Name (shown to customers)
                </label>
                <Input
                  id={`${g.key}-name`}
                  value={g.name}
                  maxLength={40}
                  placeholder="e.g. Size"
                  invalid={!!groupErrors[g.key]}
                  onChange={(e) => setGroup(gi, { name: e.target.value })}
                />
                {groupErrors[g.key] ? <p className="mt-1 text-xs font-medium text-red-700">{groupErrors[g.key]}</p> : null}
              </div>
              <Button
                variant="ghost"
                size="sm"
                disabled={gi === 0}
                onClick={() => {
                  const next = [...groups];
                  [next[gi - 1], next[gi]] = [next[gi], next[gi - 1]];
                  onChange(next, rows.map((r) => {
                    const k = [...r.comboKeys];
                    [k[gi - 1], k[gi]] = [k[gi], k[gi - 1]];
                    return { ...r, comboKeys: k };
                  }));
                }}
                aria-label={`Move ${g.name || "group"} up`}
              >
                <ArrowUp className="size-4" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="hover:bg-red-50 hover:text-red-700"
                onClick={() => {
                  const nextGroups = groups.filter((_, i) => i !== gi);
                  // Keep rows for the first value of the removed group (their prices are the most likely base).
                  const keepKey = g.values[0]?.key;
                  const nextRows = rows
                    .filter((r) => r.comboKeys[gi] === keepKey)
                    .map((r) => ({ ...r, comboKeys: r.comboKeys.filter((_, i) => i !== gi) }));
                  apply(nextGroups, nextRows);
                }}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Remove group
              </Button>
            </div>

            <div className="mt-4 space-y-2">
              {g.values.map((v, vi) => (
                <div key={v.key} className="grid gap-2 rounded-md bg-neutral-50 p-2 sm:grid-cols-[minmax(0,14rem)_1fr_auto] sm:items-center">
                  <div>
                    <Input
                      aria-label={`${g.name || "Option"} value ${vi + 1}`}
                      value={v.label}
                      maxLength={60}
                      placeholder="e.g. Large"
                      invalid={!!groupErrors[v.key]}
                      onChange={(e) => setValue(gi, vi, { label: e.target.value })}
                    />
                    {groupErrors[v.key] ? <p className="mt-1 text-xs font-medium text-red-700">{groupErrors[v.key]}</p> : null}
                  </div>
                  <Input
                    aria-label={`Description for ${v.label || `value ${vi + 1}`}`}
                    value={v.description}
                    maxLength={200}
                    placeholder="Optional: what's included / best for…"
                    onChange={(e) => setValue(gi, vi, { description: e.target.value })}
                  />
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" disabled={vi === 0} onClick={() => moveValue(gi, vi, -1)} aria-label={`Move ${v.label} up`}>
                      <ArrowUp className="size-4" aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="sm" disabled={vi === g.values.length - 1} onClick={() => moveValue(gi, vi, 1)} aria-label={`Move ${v.label} down`}>
                      <ArrowDown className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="hover:bg-red-50 hover:text-red-700"
                      disabled={g.values.length === 1}
                      onClick={() => setGroup(gi, { values: g.values.filter((_, i) => i !== vi) })}
                      aria-label={`Remove ${v.label}`}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                disabled={g.values.length >= MAX_VALUES}
                onClick={() => setGroup(gi, { values: [...g.values, { key: newKey(), label: "", description: "" }] })}
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Add value
              </Button>
            </div>
          </fieldset>
        ))}

        {groups.length < MAX_GROUPS ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const g = { key: newKey(), name: "", values: [{ key: newKey(), label: "", description: "" }] };
                apply([...groups, g], extendRows(rows, g));
              }}
            >
              <Layers className="size-3.5" aria-hidden="true" />
              Add option group
            </Button>
            <span className="text-xs text-neutral-500">Quick add:</span>
            {PRESETS.filter((p) => !groups.some((g) => g.name.toLowerCase() === p.group.name.toLowerCase())).map((p) => (
              <Button
                key={p.label}
                variant="ghost"
                size="sm"
                onClick={() => {
                  const g = { key: newKey(), name: p.group.name, values: p.group.values.map((v) => ({ ...v, key: newKey() })) };
                  apply([...groups, g], extendRows(rows, g));
                }}
              >
                + {p.label}
              </Button>
            ))}
          </div>
        ) : null}

        {rows.length > 0 ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-neutral-900">Price table · {rows.length} combinations</h3>
                <p className="text-xs text-neutral-500">Untick a combination you don&apos;t offer. Cost is private and never shown to customers.</p>
              </div>
              {comboCount > MAX_COMBOS ? <p className="text-xs font-medium text-red-700">Only the first {MAX_COMBOS} combinations are kept.</p> : null}
            </div>

            <div className="flex flex-wrap items-end gap-2 rounded-md border border-neutral-200 bg-neutral-50 p-3">
              <span className="w-full text-xs font-medium text-neutral-600 sm:w-auto sm:self-center">Fill all rows:</span>
              {(["price", "salePrice", "costPrice", "stock"] as const).map((f) => (
                <Input
                  key={f}
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  className="w-[calc(50%-0.25rem)] sm:w-28"
                  aria-label={`Set ${f} for all combinations`}
                  placeholder={f === "price" ? "Price" : f === "salePrice" ? "Sale price" : f === "costPrice" ? "Cost" : "Stock"}
                  value={bulk[f]}
                  onChange={(e) => setBulk((b) => ({ ...b, [f]: e.target.value }))}
                />
              ))}
              <Button
                variant="outline"
                size="sm"
                disabled={!Object.values(bulk).some((v) => v.trim() !== "")}
                onClick={() => {
                  onChange(
                    groups,
                    rows.map((r) => ({
                      ...r,
                      ...(bulk.price.trim() ? { price: bulk.price } : {}),
                      ...(bulk.salePrice.trim() ? { salePrice: bulk.salePrice } : {}),
                      ...(bulk.costPrice.trim() ? { costPrice: bulk.costPrice } : {}),
                      ...(bulk.stock.trim() ? { stock: bulk.stock } : {}),
                    })),
                  );
                  setBulk({ price: "", salePrice: "", costPrice: "", stock: "" });
                }}
              >
                <Wand2 className="size-3.5" aria-hidden="true" />
                Apply
              </Button>
            </div>

            <div className="overflow-x-auto rounded-md border border-neutral-200">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">Offer</th>
                    <th scope="col" className="px-3 py-2 font-medium">Combination</th>
                    <th scope="col" className="px-2 py-2 font-medium">Price</th>
                    <th scope="col" className="px-2 py-2 font-medium">Sale price</th>
                    <th scope="col" className="px-2 py-2 font-medium">Cost</th>
                    <th scope="col" className="px-2 py-2 font-medium">Stock</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Profit / piece</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {sorted.map(({ r, index }) => {
                    const label = comboLabel(groups, r);
                    const p = toNumber(r.price);
                    const sp = toNumber(r.salePrice);
                    const c = toNumber(r.costPrice);
                    const valid = p !== null && Number.isFinite(p) && p > 0;
                    const selling = valid ? effectivePrice({ price: p, salePrice: sp !== null && Number.isFinite(sp) ? sp : null }) : null;
                    const profit = selling !== null && c !== null && Number.isFinite(c) ? selling - c : null;
                    const rowErr = rowErrors[r.key] ?? {};
                    const rowMessages = Object.values(rowErr).filter(Boolean);
                    return (
                      <tr key={r.key} className={r.isActive ? "" : "bg-neutral-50 text-neutral-400"}>
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            className="size-4 accent-violet-500"
                            checked={r.isActive}
                            onChange={(e) => setRow(index, { isActive: e.target.checked })}
                            aria-label={`Offer ${label}`}
                          />
                        </td>
                        <th scope="row" className="px-3 py-2 text-left font-medium text-neutral-900">
                          {label}
                          {rowMessages.length > 0 ? (
                            <span className="mt-0.5 block text-xs font-medium text-red-700">{rowMessages.join(" · ")}</span>
                          ) : null}
                        </th>
                        {(["price", "salePrice", "costPrice", "stock"] as const).map((f) => (
                          <td key={f} className="px-2 py-1.5">
                            <Input
                              type="number"
                              min={0}
                              step={1}
                              inputMode="numeric"
                              className="h-9 w-28"
                              aria-label={`${f === "price" ? "Price" : f === "salePrice" ? "Sale price" : f === "costPrice" ? "Cost" : "Stock"} for ${label}`}
                              value={r[f]}
                              invalid={Boolean(rowErr[f]) || (f === "price" && r.isActive && !valid)}
                              onChange={(e) => setRow(index, { [f]: e.target.value })}
                            />
                          </td>
                        ))}
                        <td className={`px-3 py-2 text-right tabular-nums ${profit === null ? "text-neutral-400" : profit < 0 ? "font-medium text-red-700" : "font-medium text-emerald-700"}`}>
                          {profit === null ? "—" : formatPrice(profit)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {error ? (
          <p className="text-xs font-medium text-red-700" role="alert">
            {error}
          </p>
        ) : null}
      </CardBody>
    </Card>
  );
}
