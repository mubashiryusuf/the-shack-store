"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Minus, Plus, Search } from "lucide-react";
import { newKey } from "@/lib/new-key";
import { cn, formatPrice } from "@/lib/utils";
import { PICKUP_RULES, formatDay, formatPickup } from "@/modules/pickups/pickup.rules";
import { PICKUP_SOURCES, PICKUP_SOURCE_LABELS, type PickupDTO, type PickupDay, type PickupSource } from "@/modules/pickups/pickup.types";
import type { StaffPickupInput } from "@/modules/pickups/pickup.validation";
import { apiClient } from "@/services/api-client";
import { basketKey } from "@/components/order/basket-key";
import { orderLines, type OrderDish } from "@/components/order/dish";
import { searchDishes } from "@/components/order/search-dishes";
import { useToast } from "./toast";
import { Button, Card, CardBody, CardHeader, Field, Input, Select, Textarea, describedBy } from "./ui";
import { useApiErrorHandler } from "./use-api-error";

interface Section {
  slug: string;
  name: string;
  dishes: OrderDish[];
}

const STAFF_SOURCES = PICKUP_SOURCES.filter((s): s is Exclude<PickupSource, "website"> => s !== "website");

/** Minus, count and plus for one line of the order. */
function Stepper({ name, qty, onChange }: { name: string; qty: number; onChange: (by: number) => void }) {
  return (
    <div role="group" aria-label={`${name} quantity`} className="flex shrink-0 items-center gap-1">
      <Button variant="outline" size="sm" className="size-9 px-0! sm:size-8" aria-label={`One fewer ${name}`} onClick={() => onChange(-1)}>
        <Minus className="size-4" aria-hidden="true" />
      </Button>
      <span aria-live="polite" className="w-8 text-center text-sm font-semibold text-neutral-900 tabular-nums">
        {qty}
      </span>
      <Button variant="outline" size="sm" className="size-9 px-0! sm:size-8" aria-label={`One more ${name}`} disabled={qty >= PICKUP_RULES.staffMaxEach} onClick={() => onChange(1)}>
        <Plus className="size-4" aria-hidden="true" />
      </Button>
    </div>
  );
}

/** Staff put together an order themselves: dishes on the left, the bill and customer on the right. */
export function NewOrderForm({ sections, days }: { sections: Section[]; days: PickupDay[] }) {
  const router = useRouter();
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const [query, setQuery] = useState("");
  const [section, setSection] = useState(sections[0]?.slug ?? "");
  const [items, setItems] = useState<Record<string, number>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  /** Same key until the order changes, so saving again after a lost connection can't add it twice. */
  const attempt = useRef<{ content: string; key: string } | null>(null);

  const dishes = sections.flatMap((s) => s.dishes);
  const searching = query.trim() !== "";
  const shown = searching ? searchDishes(dishes, query) : (sections.find((s) => s.slug === section)?.dishes ?? []);
  const { lines } = orderLines(dishes, { items, slot: null });
  const total = lines.reduce((n, l) => n + l.price * l.qty, 0);
  const count = lines.reduce((n, l) => n + l.qty, 0);

  function change(key: string, by: number) {
    setErrors((e) => ({ ...e, items: "" }));
    setItems((now) => {
      const qty = Math.min(PICKUP_RULES.staffMaxEach, Math.max(0, (now[key] ?? 0) + by));
      const next = { ...now, [key]: qty };
      if (qty === 0) delete next[key];
      return next;
    });
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    if (lines.length === 0) return setErrors({ items: "Add at least one dish" });
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const [date, time] = text("slot").split("#");
    const body: Omit<StaffPickupInput, "key"> = {
      items: lines.map((l) => ({ id: l.id, option: l.option, qty: l.qty })),
      total,
      source: text("source") as StaffPickupInput["source"],
      slot: time ? { date, time: Number(time) } : null,
      name: text("name"),
      phone: text("phone"),
      notes: text("notes"),
    };
    const content = JSON.stringify(body);
    if (attempt.current?.content !== content) attempt.current = { content, key: newKey() };
    setSaving(true);
    setErrors({});
    try {
      const { data } = await apiClient.post<PickupDTO>("/admin/pickups", { ...body, key: attempt.current.key });
      toast.success(`Order ${data.reference} added.`);
      router.push("/admin/pickups");
      router.refresh();
    } catch (error) {
      setErrors(handleError(error, "Could not save the order."));
      router.refresh(); // prices or sold-out dishes may have changed
      setSaving(false);
    }
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1.5fr_1fr] lg:gap-6">
      <Card className="overflow-hidden">
        <div className="space-y-3 border-b border-neutral-200 p-3 sm:p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-3 left-3 size-4 text-neutral-500" aria-hidden="true" />
            <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the menu" aria-label="Search the menu" autoComplete="off" className="pl-9" />
          </div>
          {searching ? null : (
            <div role="group" aria-label="Menu sections" className="flex flex-wrap gap-1.5">
              {sections.map((s) => (
                <Button key={s.slug} size="sm" variant={s.slug === section ? "primary" : "secondary"} aria-pressed={s.slug === section} onClick={() => setSection(s.slug)}>
                  {s.name}
                </Button>
              ))}
            </div>
          )}
        </div>
        <p role="status" className={cn("px-4 pt-3 text-sm text-neutral-600", !searching && "sr-only")}>
          {searching ? (shown.length === 0 ? `Nothing on the menu matches "${query.trim()}".` : `${shown.length} ${shown.length === 1 ? "dish" : "dishes"} found`) : ""}
        </p>
        <ul className="divide-y divide-neutral-100">
          {shown.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-medium text-neutral-900">{d.name}</p>
                {d.description ? <p className="text-xs text-neutral-600">{d.description}</p> : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(d.options.length ? d.options : [{ sku: undefined, name: "", price: d.price, soldOut: false }]).map((o) => {
                  const key = basketKey(d.id, o.sku);
                  const label = o.name ? `${d.name}, ${o.name}` : d.name;
                  const soldOut = d.soldOut || o.soldOut;
                  return (
                    <Button key={key} variant="outline" size="sm" disabled={soldOut} aria-label={`Add ${label}, ${formatPrice(o.price)}${soldOut ? ", sold out" : ""}`} onClick={() => change(key, 1)}>
                      {o.name ? <span>{o.name}</span> : null}
                      <span className="tabular-nums">{soldOut ? "Sold out" : formatPrice(o.price)}</span>
                      {items[key] ? <span className="rounded-full bg-violet-600 px-1.5 text-paper tabular-nums">{items[key]}</span> : <Plus className="size-3.5" aria-hidden="true" />}
                    </Button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="lg:sticky lg:top-6">
        <CardHeader title="This order" description={`${count} ${count === 1 ? "item" : "items"}`} actions={<p className="text-2xl font-semibold text-neutral-900 tabular-nums" aria-live="polite">{formatPrice(total)}</p>} />
        <CardBody>
          {lines.length === 0 ? (
            <p className="text-sm text-neutral-600">Tap a price on the menu to add it.</p>
          ) : (
            <ul className="max-h-80 space-y-2 overflow-y-auto">
              {lines.map((l) => (
                <li key={l.key} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-neutral-900">{l.name}</p>
                    <p className="text-xs text-neutral-600 tabular-nums">{formatPrice(l.price * l.qty)}</p>
                  </div>
                  <Stepper name={l.name} qty={l.qty} onChange={(by) => change(l.key, by)} />
                </li>
              ))}
            </ul>
          )}
          {errors.items ? (
            <p role="alert" className="mt-2 text-xs font-medium text-red-700">
              {errors.items}
            </p>
          ) : null}

          <form onSubmit={onSubmit} noValidate className="mt-5 grid gap-4 border-t border-neutral-200 pt-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <Field id="source" label="Taken">
              <Select id="source" name="source" defaultValue="counter">
                {STAFF_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {PICKUP_SOURCE_LABELS[s]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="slot" label="Collecting" error={errors.slot}>
              <Select id="slot" name="slot" defaultValue="" invalid={!!errors.slot} aria-describedby={describedBy("slot", errors.slot)}>
                <option value="">Now</option>
                {days.map((d) => (
                  <optgroup key={d.date} label={formatDay(d.date)}>
                    {d.slots.map((s) => (
                      <option key={s.time} value={`${d.date}#${s.time}`}>
                        {formatPickup(d.date, s.time, "short")}
                        {s.available ? "" : " (busy)"}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Select>
            </Field>
            <Field id="name" label="Name (optional)" error={errors.name}>
              <Input id="name" name="name" maxLength={80} autoComplete="off" placeholder="Walk-in customer" invalid={!!errors.name} aria-describedby={describedBy("name", errors.name)} />
            </Field>
            <Field id="phone" label="Phone (optional)" error={errors.phone}>
              <Input id="phone" name="phone" type="tel" maxLength={24} autoComplete="off" placeholder="0300 1234567" invalid={!!errors.phone} aria-describedby={describedBy("phone", errors.phone)} />
            </Field>
            <Field id="notes" label="Note for the kitchen (optional)" className="sm:col-span-2 lg:col-span-1 xl:col-span-2" error={errors.notes}>
              <Textarea id="notes" name="notes" rows={2} maxLength={300} invalid={!!errors.notes} aria-describedby={describedBy("notes", errors.notes)} />
            </Field>
            <Button type="submit" loading={saving} className="h-11 sm:col-span-2 lg:col-span-1 xl:col-span-2">
              Save order
            </Button>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
