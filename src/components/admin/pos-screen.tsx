"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Bike, Check, Minus, Plus, Printer, Search, ShoppingBag, Store, Trash2, UtensilsCrossed, X } from "lucide-react";
import { newKey } from "@/lib/new-key";
import { cn, formatPrice } from "@/lib/utils";
import { PICKUP_RULES, formatDay, formatPickup } from "@/modules/pickups/pickup.rules";
import { ORDER_TYPES, ORDER_TYPE_LABELS, PICKUP_SOURCES, PICKUP_SOURCE_LABELS, type OrderType, type PickupDTO, type PickupDay, type PickupSource } from "@/modules/pickups/pickup.types";
import type { StaffPickupInput } from "@/modules/pickups/pickup.validation";
import { discountAmount, promoProblem, type DiscountKind, type PromoDTO } from "@/modules/promos/promo.types";
import { apiClient } from "@/services/api-client";
import { basketKey } from "@/components/order/basket-key";
import { orderLines, type OrderDish } from "@/components/order/dish";
import { searchDishes } from "@/components/order/search-dishes";
import { useBillPrinter } from "./bill";
import { PaymentFields, changeDue, paymentInput, type PaymentChoice } from "./payment-fields";
import { Button, Field, Input, Select, Textarea, buttonClass, describedBy } from "./ui";
import { useApiErrorHandler } from "./use-api-error";

interface Section {
  slug: string;
  name: string;
  dishes: OrderDish[];
}

const STAFF_SOURCES = PICKUP_SOURCES.filter((s): s is Exclude<PickupSource, "website"> => s !== "website");
const AUTO_PRINT = "shack-auto-print";
const EMPTY = { type: "takeaway" as OrderType, kind: "percent" as DiscountKind, off: "", promo: "", payment: { method: "cash", received: "" } as PaymentChoice, source: "counter" as StaffPickupInput["source"], slot: "", name: "", phone: "", address: "", notes: "" };

function DishCard({ dish, items, onAdd, eager }: { dish: OrderDish; items: Record<string, number>; onAdd: (key: string) => void; eager: boolean }) {
  const options = dish.options.length ? dish.options : null;
  const count = (options ?? [{ sku: undefined }]).reduce((n, o) => n + (items[basketKey(dish.id, o.sku)] ?? 0), 0);
  const photo = (
    <span className="relative block aspect-4/3 overflow-hidden bg-neutral-100">
      {dish.image ? (
        <Image src={dish.image} alt="" fill sizes="(min-width: 1280px) 200px, (min-width: 640px) 30vw, 45vw" loading={eager ? "eager" : "lazy"} className={cn("object-cover transition-transform duration-300 group-hover:scale-105", dish.soldOut && "grayscale")} />
      ) : (
        <UtensilsCrossed className="absolute inset-0 m-auto size-8 text-neutral-400" aria-hidden="true" />
      )}
      {count > 0 ? (
        <span key={count} className="pos-count absolute top-2 right-2 grid min-w-7 place-items-center rounded-full bg-violet-600 px-2 py-1 text-xs font-bold text-paper tabular-nums shadow-lg">
          {count}
          <span className="sr-only"> in this order</span>
        </span>
      ) : null}
    </span>
  );
  const shell = cn("group flex h-full w-full flex-col overflow-hidden rounded-xl border bg-white text-left transition-[border-color,transform]", count > 0 ? "border-violet-500" : "border-neutral-200");

  if (!options) {
    return (
      <button type="button" disabled={dish.soldOut} onClick={() => onAdd(basketKey(dish.id))} className={cn(shell, "cursor-pointer hover:border-violet-500/60 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60")}>
        {photo}
        <span className="flex flex-1 flex-col justify-between gap-1 p-3">
          <span className="text-sm leading-snug font-medium text-neutral-900">{dish.name}</span>
          <span className="text-sm font-semibold text-neutral-700 tabular-nums">{dish.soldOut ? "Sold out" : formatPrice(dish.price)}</span>
        </span>
      </button>
    );
  }
  return (
    <div className={shell}>
      {photo}
      <div className="flex flex-1 flex-col justify-between gap-2 p-3">
        <p className="text-sm leading-snug font-medium text-neutral-900">{dish.name}</p>
        <div className="grid gap-2">
          {options.map((o) => {
            const soldOut = dish.soldOut || o.soldOut;
            return (
              <Button key={o.sku} variant="secondary" size="sm" disabled={soldOut} aria-label={`Add ${dish.name}, ${o.name}, ${soldOut ? "sold out" : formatPrice(o.price)}`} onClick={() => onAdd(basketKey(dish.id, o.sku))} className="h-auto! min-h-9 w-full justify-between! py-1.5 whitespace-normal! active:scale-[0.97]">
                <span className="text-left">{o.name}</span>
                <span className="tabular-nums">{soldOut ? "Sold out" : formatPrice(o.price)}</span>
              </Button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** What to do right after a sale: give change, print, start the next one. */
function SaleDone({ order, change, onPrint, onNext }: { order: PickupDTO; change: number | null; onPrint: () => void; onNext: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="sale-done" onCancel={(e) => { e.preventDefault(); onNext(); }} className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-neutral-200 bg-white p-6 text-center text-neutral-900 shadow-xl backdrop:bg-black/70 backdrop:backdrop-blur-sm">
      <span className="pos-count mx-auto grid size-14 place-items-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300">
        <Check className="size-7" strokeWidth={3} aria-hidden="true" />
      </span>
      <h2 id="sale-done" className="mt-4 text-lg font-semibold">
        Order {order.reference} saved
      </h2>
      {change ? (
        <p className="mt-3 rounded-xl bg-neutral-100 p-4">
          <span className="block text-sm text-neutral-600">Give back</span>
          <span className="text-4xl font-semibold tabular-nums">{formatPrice(change)}</span>
        </p>
      ) : (
        <p className="mt-1 text-neutral-600 tabular-nums">
          {formatPrice(order.total)}, {order.paid ? "paid" : "to be paid later"}
        </p>
      )}
      <div className="mt-5 grid gap-2">
        <Button className="h-12" autoFocus onClick={onNext}>
          Next order
        </Button>
        <Button variant="outline" className="h-11" onClick={onPrint}>
          <Printer className="size-4" aria-hidden="true" />
          Print bill
        </Button>
        <Link href="/admin/pickups" className={buttonClass("ghost")}>
          See all orders
        </Link>
      </div>
    </dialog>
  );
}

/** Point of sale: dishes on the left, the bill on the right. On phones the bill slides over the menu. */
export function PosScreen({ sections, days, promos, today }: { sections: Section[]; days: PickupDay[]; promos: PromoDTO[]; today: string }) {
  const router = useRouter();
  const handleError = useApiErrorHandler();
  const { printBill, billSheet } = useBillPrinter();
  const [query, setQuery] = useState("");
  const [section, setSection] = useState(sections[0]?.slug ?? "");
  const [items, setItems] = useState<Record<string, number>>({});
  const [sale, setSale] = useState(EMPTY);
  const { type, kind, off, promo, payment } = sale;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [showBill, setShowBill] = useState(false);
  const [autoPrint, setAutoPrint] = useState(true);
  const [done, setDone] = useState<{ order: PickupDTO; change: number | null } | null>(null);
  /** Same key until the order changes, so saving again after a lost connection can't add it twice. */
  const attempt = useRef<{ content: string; key: string } | null>(null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    // Read after the first render: the server doesn't know this browser's choice.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAutoPrint(localStorage.getItem(AUTO_PRINT) !== "off");
  }, []);

  useEffect(() => {
    if (!showBill) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setShowBill(false);
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = before;
      document.removeEventListener("keydown", close);
    };
  }, [showBill]);

  // The field to fix may be scrolled out of the bill.
  useEffect(() => {
    if (Object.values(errors).some(Boolean)) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [errors]);

  const dishes = sections.flatMap((s) => s.dishes);
  const searching = query.trim() !== "";
  const shown = searching ? searchDishes(dishes, query) : (sections.find((s) => s.slug === section)?.dishes ?? []);
  const { lines } = orderLines(dishes, { items, slot: null });
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const subtotal = lines.reduce((n, l) => n + l.price * l.qty, 0);
  const code = promos.find((p) => p.code === promo);
  const codeProblem = code && lines.length > 0 ? promoProblem(code, subtotal, today) : null;
  const tooMuch = !code && off !== "" && (kind === "percent" ? Number(off) > 100 : Number(off) > subtotal && lines.length > 0);
  const discount = code ? (codeProblem ? 0 : discountAmount(subtotal, code)) : Number(off) > 0 && !tooMuch ? discountAmount(subtotal, { kind, value: Number(off) }) : 0;
  const total = subtotal - discount;

  const set = (change: Partial<typeof EMPTY>) => {
    setErrors({});
    setSale((s) => ({ ...s, ...change }));
  };
  const change = (key: string, by: number) => {
    setErrors({});
    setItems((now) => {
      const qty = Math.min(PICKUP_RULES.staffMaxEach, Math.max(0, (now[key] ?? 0) + by));
      const next = { ...now, [key]: qty };
      if (qty === 0) delete next[key];
      return next;
    });
  };
  const clear = useCallback(() => {
    setItems({});
    setSale(EMPTY);
    setErrors({});
    setQuery("");
    setShowBill(false);
    setDone(null);
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    if (lines.length === 0) return setErrors({ items: "Add at least one item" });
    if (codeProblem) return setErrors({ promoCode: codeProblem });
    if (tooMuch) return setErrors({ discount: kind === "percent" ? "A percentage can't be more than 100" : "The discount is more than the bill" });
    if (payment.method === "cash" && payment.received !== "" && Number(payment.received) < total) return document.getElementById("pos-received")?.focus();
    const [date, time] = sale.slot.split("#");
    const body: Omit<StaffPickupInput, "key"> = {
      items: lines.map((l) => ({ id: l.id, option: l.option, qty: l.qty })),
      total,
      source: sale.source,
      slot: time ? { date, time: Number(time) } : null,
      name: sale.name,
      phone: sale.phone,
      notes: sale.notes,
      type,
      address: sale.address,
      discount: !code && Number(off) > 0 ? { kind, value: Number(off) } : null,
      promoCode: code?.code ?? null,
      payment: paymentInput(payment),
    };
    const content = JSON.stringify(body);
    if (attempt.current?.content !== content) attempt.current = { content, key: newKey() };
    setSaving(true);
    setErrors({});
    try {
      const { data: order } = await apiClient.post<PickupDTO>("/admin/pickups", { ...body, key: attempt.current.key });
      attempt.current = null; // the next customer may order exactly the same
      setDone({ order, change: changeDue(payment, total) });
      if (autoPrint) printBill(order);
    } catch (error) {
      setErrors(handleError(error, "Could not save the order."));
    } finally {
      setSaving(false);
      router.refresh(); // prices or sold-out dishes may have changed
    }
  }

  const discountError = errors.discount ?? (tooMuch ? (kind === "percent" ? "Up to 100%" : "More than the bill") : undefined);
  const promoError = errors.promoCode ?? codeProblem ?? undefined;

  const details = (
    <div className="grid grid-cols-2 gap-3 border-t border-neutral-200 pt-5">
      <Field id="source" label="Taken">
        <Select id="source" name="source" value={sale.source} onChange={(e) => set({ source: e.target.value as StaffPickupInput["source"] })}>
          {STAFF_SOURCES.map((s) => (
            <option key={s} value={s}>
              {PICKUP_SOURCE_LABELS[s]}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="slot" label={type === "delivery" ? "Wanted" : "Collecting"} error={errors.slot}>
        <Select id="slot" name="slot" value={sale.slot} onChange={(e) => set({ slot: e.target.value })} invalid={!!errors.slot} aria-describedby={describedBy("slot", errors.slot)}>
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
      <Field id="name" label="Name" error={errors.name}>
        <Input id="name" name="name" value={sale.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} autoComplete="off" placeholder="Optional" invalid={!!errors.name} aria-describedby={describedBy("name", errors.name)} />
      </Field>
      <Field id="phone" label="Phone" required={type === "delivery"} error={errors.phone}>
        <Input id="phone" name="phone" value={sale.phone} onChange={(e) => set({ phone: e.target.value })} type="tel" maxLength={24} autoComplete="off" placeholder={type === "delivery" ? "0300 1234567" : "Optional"} invalid={!!errors.phone} aria-describedby={describedBy("phone", errors.phone)} />
      </Field>
      {type === "delivery" ? (
        <Field id="address" label="Delivery address" required className="col-span-2" error={errors.address}>
          <Textarea id="address" name="address" value={sale.address} onChange={(e) => set({ address: e.target.value })} rows={2} maxLength={300} invalid={!!errors.address} aria-describedby={describedBy("address", errors.address)} />
        </Field>
      ) : null}
      <Field id="notes" label="Note for the kitchen" className="col-span-2" error={errors.notes}>
        <Input id="notes" name="notes" value={sale.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={300} autoComplete="off" placeholder="Optional" invalid={!!errors.notes} aria-describedby={describedBy("notes", errors.notes)} />
      </Field>
    </div>
  );

  return (
    <div className="grid items-start gap-4 pb-20 lg:grid-cols-[1fr_24rem] lg:gap-6 lg:pb-0">
      {/* Menu */}
      <section aria-label="Menu">
        <div className="relative">
          <Search className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-neutral-500" aria-hidden="true" />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the menu" aria-label="Search the menu" autoComplete="off" className="h-11! pl-10" />
        </div>
        {searching ? null : (
          <div role="group" aria-label="Menu sections" className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {sections.map((s) => (
              <Button key={s.slug} variant={s.slug === section ? "primary" : "secondary"} aria-pressed={s.slug === section} onClick={() => setSection(s.slug)} className="h-11! sm:h-10!">
                {s.name}
              </Button>
            ))}
          </div>
        )}
        <p role="status" className={cn("mt-3 text-sm text-neutral-600", !searching && "sr-only")}>
          {searching ? (shown.length === 0 ? `Nothing on the menu matches "${query.trim()}".` : `${shown.length} ${shown.length === 1 ? "item" : "items"} found`) : ""}
        </p>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
          {shown.map((d, i) => (
            <li key={d.id}>
              <DishCard dish={d} items={items} onAdd={(key) => change(key, 1)} eager={i < 6} />
            </li>
          ))}
        </ul>
      </section>

      {/* Bill */}
      <section
        aria-label="This order"
        className={cn(
          "border-neutral-200 bg-white lg:sticky lg:top-6 lg:max-h-[calc(100dvh-7.5rem)] lg:rounded-xl lg:border",
          showBill ? "admin-fade-in fixed inset-0 z-50 flex flex-col" : "hidden",
          "lg:flex! lg:flex-col",
        )}
      >
        <header className="flex items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3">
          <h2 className="font-semibold text-neutral-900">
            This order <span className="font-normal text-neutral-600 tabular-nums">({count})</span>
          </h2>
          <div className="flex gap-1">
            {count > 0 ? (
              <Button variant="ghost" size="sm" onClick={clear}>
                <Trash2 className="size-4" aria-hidden="true" />
                Clear
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setShowBill(false)}>
              <X className="size-4" aria-hidden="true" />
              Back to menu
            </Button>
          </div>
        </header>

        <form ref={form} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4">
            {lines.length === 0 ? (
              <div className="py-6 text-center">
                <ShoppingBag className="mx-auto size-8 text-neutral-400" aria-hidden="true" />
                <p className="mt-2 text-sm text-neutral-600">Tap an item to add it.</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {lines.map((l) => (
                  <li key={l.key} className="admin-fade-in flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-neutral-900">{l.name}</p>
                      <p className="text-xs text-neutral-600 tabular-nums">{formatPrice(l.price * l.qty)}</p>
                    </div>
                    <div role="group" aria-label={`${l.name} quantity`} className="flex shrink-0 items-center gap-1">
                      <Button variant="outline" className="size-10 px-0!" aria-label={l.qty === 1 ? `Remove ${l.name}` : `One fewer ${l.name}`} onClick={() => change(l.key, -1)}>
                        {l.qty === 1 ? <Trash2 className="size-4" aria-hidden="true" /> : <Minus className="size-4" aria-hidden="true" />}
                      </Button>
                      <span aria-live="polite" className="w-8 text-center text-sm font-semibold text-neutral-900 tabular-nums">
                        {l.qty}
                      </span>
                      <Button variant="outline" className="size-10 px-0!" aria-label={`One more ${l.name}`} disabled={l.qty >= PICKUP_RULES.staffMaxEach} onClick={() => change(l.key, 1)}>
                        <Plus className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {errors.items ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {errors.items}
              </p>
            ) : null}

            <fieldset className="border-t border-neutral-200 pt-5">
              <legend className="sr-only">Kind of order</legend>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-neutral-100 p-1">
                {ORDER_TYPES.map((t) => {
                  const Icon = t === "delivery" ? Bike : Store;
                  return (
                    <label key={t} className={cn("flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-violet-500", type === t ? "bg-violet-600 text-paper" : "text-neutral-600 hover:text-neutral-900")}>
                      <input type="radio" name="type" value={t} checked={type === t} onChange={() => set({ type: t })} className="sr-only" />
                      <Icon className="size-4" aria-hidden="true" />
                      {ORDER_TYPE_LABELS[t]}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* A delivery can't go out without its address; a walk-in only needs to pay. */}
            {type === "delivery" ? details : null}
            <div className="border-t border-neutral-200 pt-5">
              <PaymentFields id="pos" total={total} value={payment} onChange={(p) => set({ payment: p })} allowLater error={errors.received ?? errors.payment} />
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-neutral-200 pt-5">
              <Field id="off" label="Discount" error={discountError}>
                <div className="flex">
                  <Input id="off" inputMode="numeric" autoComplete="off" placeholder="0" value={off} disabled={!!code} invalid={!!discountError} aria-describedby={describedBy("off", discountError)} onChange={(e) => set({ off: e.target.value.replace(/\D/g, "").slice(0, 6) })} className="rounded-r-none tabular-nums" />
                  <Select aria-label="Discount in" value={kind} disabled={!!code} onChange={(e) => set({ kind: e.target.value as DiscountKind })} className="w-16! shrink-0 rounded-l-none border-l-0 pr-1! pl-2">
                    <option value="percent">%</option>
                    <option value="amount">Rs</option>
                  </Select>
                </div>
              </Field>
              <Field id="promo" label="Promo code" error={promoError}>
                <Select id="promo" value={promo} disabled={promos.length === 0} invalid={!!promoError} aria-describedby={describedBy("promo", promoError)} onChange={(e) => set({ promo: e.target.value, off: "" })}>
                  <option value="">{promos.length === 0 ? "None set up" : "None"}</option>
                  {promos.map((p) => (
                    <option key={p.id} value={p.code}>
                      {p.code} ({p.kind === "percent" ? `${p.value}%` : formatPrice(p.value)})
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            {type === "takeaway" ? details : null}
          </div>

          <footer className="space-y-3 border-t border-neutral-200 bg-neutral-50 p-4 lg:rounded-b-xl">
            <dl className="space-y-1 text-sm text-neutral-600 tabular-nums">
              {discount > 0 ? (
                <>
                  <div className="flex justify-between">
                    <dt>Subtotal</dt>
                    <dd>{formatPrice(subtotal)}</dd>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <dt>Discount</dt>
                    <dd>- {formatPrice(discount)}</dd>
                  </div>
                </>
              ) : null}
              {type === "delivery" ? (
                <div className="flex justify-between">
                  <dt>Delivery</dt>
                  <dd>Free</dd>
                </div>
              ) : null}
              <div className="flex items-baseline justify-between text-neutral-900">
                <dt className="font-medium">Total</dt>
                <dd className="text-3xl font-semibold" aria-live="polite">
                  {formatPrice(total)}
                </dd>
              </div>
            </dl>
            <Button type="submit" loading={saving} className="h-12 w-full text-base!">
              {payment.method === "later" ? "Save order, pay later" : "Take payment and save"}
            </Button>
            <label className="flex cursor-pointer items-center justify-center gap-2 text-xs text-neutral-600">
              <input
                type="checkbox"
                checked={autoPrint}
                onChange={(e) => {
                  setAutoPrint(e.target.checked);
                  localStorage.setItem(AUTO_PRINT, e.target.checked ? "on" : "off");
                }}
                className="size-4 accent-violet-500"
              />
              Print the bill after saving
            </label>
          </footer>
        </form>
      </section>

      {/* Phones: always one tap from the bill */}
      {showBill ? null : (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden print:hidden">
          <Button className="h-12 w-full justify-between! text-base!" disabled={count === 0} onClick={() => setShowBill(true)}>
            <span>{count === 0 ? "Tap an item to add it" : `See order (${count})`}</span>
            <span className="tabular-nums">{formatPrice(total)}</span>
          </Button>
        </div>
      )}

      {done ? <SaleDone order={done.order} change={done.change} onPrint={() => printBill(done.order)} onNext={clear} /> : null}
      {billSheet}
    </div>
  );
}
