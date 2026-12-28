"use client";

import { useState } from "react";
import { ChevronDown, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatQty, type RecipeLine, type Recipes, type StockItemDTO } from "@/modules/stock/stock.types";
import { apiClient } from "@/services/api-client";
import { typed } from "./form-dialog";
import { Badge, Button, Card, Input, Select } from "./ui";
import { useSave } from "./use-save";

export interface RecipeDish {
  id: string;
  name: string;
  /** One entry per size, or a single one without a name. `key` is what the recipe is saved under. */
  sizes: { key: string; name: string }[];
}

type Draft = { itemId: string; qty: string }[];
const toDraft = (lines: RecipeLine[] = []): Draft => lines.map((l) => ({ itemId: l.itemId, qty: String(l.qty) }));

function SizeEditor({ dish, size, lines, stock }: { dish: RecipeDish; size: RecipeDish["sizes"][number]; lines: RecipeLine[]; stock: StockItemDTO[] }) {
  const { save, saving, errors } = useSave();
  const [draft, setDraft] = useState<Draft>(() => toDraft(lines));
  const [problem, setProblem] = useState("");
  const left = stock.filter((s) => !draft.some((d) => d.itemId === s.id));
  const label = size.name || dish.name;
  const edit = (next: Draft) => {
    setProblem("");
    setDraft(next);
  };

  async function store(keys: string[]) {
    if (draft.some((d) => !typed(d.qty))) return setProblem("Enter how much of each stock item it uses.");
    await save(() => apiClient.put("/admin/recipes", { keys, lines: draft.map((d) => ({ itemId: d.itemId, qty: typed(d.qty) })) }), keys.length > 1 ? `Saved for every size of ${dish.name}.` : `${dish.name}${size.name ? `, ${size.name}` : ""} saved.`);
  }

  return (
    <div className="rounded-lg border border-neutral-200 p-3 sm:p-4">
      {size.name ? <h4 className="mb-3 text-sm font-semibold text-neutral-900">{size.name}</h4> : null}
      <ul className="space-y-2">
        {draft.map((d, i) => {
          const s = stock.find((x) => x.id === d.itemId);
          return (
            <li key={d.itemId} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 text-sm text-neutral-900">{s?.name}</span>
              <Input className="w-24!" inputMode="decimal" value={d.qty} aria-label={`${s?.name} in one ${label}, in ${s?.unit}`} onChange={(e) => edit(draft.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} />
              <span className="w-14 text-sm text-neutral-600">{s?.unit}</span>
              <Button variant="ghost" className="size-10 px-0!" aria-label={`Remove ${s?.name} from ${label}`} onClick={() => edit(draft.filter((_, j) => j !== i))}>
                <X className="size-4" aria-hidden="true" />
              </Button>
            </li>
          );
        })}
      </ul>
      {problem || errors.lines ? <p role="alert" className="mt-2 text-xs font-medium text-red-700">{problem || errors.lines}</p> : null}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {left.length > 0 ? (
          <Select className="w-auto! min-w-40" value="" aria-label={`Add an item to ${label}`} onChange={(e) => edit([...draft, { itemId: e.target.value, qty: "1" }])}>
            <option value="">Add an item</option>
            {left.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        ) : null}
        <Button loading={saving} onClick={() => void store([size.key])}>Save</Button>
        {dish.sizes.length > 1 ? (
          <Button variant="outline" disabled={saving} onClick={() => void store(dish.sizes.map((s) => s.key))}>Save for every size</Button>
        ) : null}
      </div>
    </div>
  );
}

/** What each dish takes from the stock when it is sold. */
export function RecipeEditor({ sections, recipes, stock }: { sections: { slug: string; name: string; dishes: RecipeDish[] }[]; recipes: Recipes; stock: StockItemDTO[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const names = new Map(stock.map((s) => [s.id, s]));
  return (
    <div className="space-y-6">
      {sections.map((s) => (
        <Card key={s.slug} className="overflow-hidden">
          <h2 className="border-b border-neutral-200 px-4 py-3 font-semibold text-neutral-900 sm:px-5">{s.name}</h2>
          <ul className="divide-y divide-neutral-100">
            {s.dishes.map((d) => {
              const done = d.sizes.filter((x) => recipes[x.key]?.length).length;
              const first = recipes[d.sizes[0].key] ?? [];
              const isOpen = open === d.id;
              return (
                <li key={d.id}>
                  <h3>
                    <button type="button" aria-expanded={isOpen} aria-controls={`recipe-${d.id}`} onClick={() => setOpen(isOpen ? null : d.id)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none focus-visible:ring-inset sm:px-5">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-neutral-900">{d.name}</span>
                        <span className="block text-xs text-neutral-600">
                          {d.sizes.length === 1 && first.length ? first.flatMap((l) => { const i = names.get(l.itemId); return i ? [`${formatQty(l.qty, i.unit)} ${i.name}`] : []; }).join(", ") : d.sizes.length > 1 ? `${done} of ${d.sizes.length} sizes set` : ""}
                        </span>
                      </span>
                      <Badge tone={done === d.sizes.length ? "emerald" : "neutral"}>{done === d.sizes.length ? "Set" : "Not set"}</Badge>
                      <ChevronDown className={cn("size-4 shrink-0 text-neutral-500 transition-transform", isOpen && "rotate-180")} aria-hidden="true" />
                    </button>
                  </h3>
                  {isOpen ? (
                    <div id={`recipe-${d.id}`} className="admin-fade-in grid gap-3 px-4 pb-4 sm:px-5 lg:grid-cols-2">
                      {d.sizes.map((size) => (
                        // A save elsewhere (every size at once) starts the editor again from what was saved.
                        <SizeEditor key={`${size.key}-${JSON.stringify(recipes[size.key] ?? [])}`} dish={d} size={size} lines={recipes[size.key] ?? []} stock={stock} />
                      ))}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
      {sections.length === 0 ? <Card className="p-6 text-sm text-neutral-600"><Plus className="mr-2 inline size-4" aria-hidden="true" />Add items to the menu first.</Card> : null}
    </div>
  );
}
