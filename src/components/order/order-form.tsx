"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { MessageCircle } from "lucide-react";
import { useStoreInfo } from "@/components/business/store-info-provider";
import { LARGE_ORDER_ENQUIRY, WEBSITE_ORDERS, menuOrderMessage, whatsappLink, type WeekHours } from "@/content/business";
import { newKey } from "@/lib/new-key";
import { cn, formatPrice } from "@/lib/utils";
import { PICKUP_RULES, addDays, formatDay, formatPickup, kitchenNow } from "@/modules/pickups/pickup.rules";
import type { PickupConfirmationDTO, PickupDay } from "@/modules/pickups/pickup.types";
import type { PickupCreateInput } from "@/modules/pickups/pickup.validation";
import { ApiClientError, apiClient } from "@/services/api-client";
import { btn } from "@/components/shack/button";
import { changeQty, clearBasket, setSlot, useBasket } from "./basket";
import { orderLines, type OrderDish } from "./dish";
import { Field, FieldError, Select, inputCls } from "./field";
import { saveLastOrder } from "./last-order";
import { QtyControl } from "./qty-control";
import { Ticket } from "./ticket";
import { openWhatsapp, whatsappOrderLink, whatsappOrderMessage } from "./whatsapp-order";

type Errors = Partial<Record<"items" | "time" | "name" | "phone" | "form", string>>;
/** The id to focus for each error, in page order. */
const FOCUS_ORDER = [
  ["items", "items-group"],
  ["time", "time-group"],
  ["name", "name"],
  ["phone", "phone"],
] as const;

function dayLabel(date: string, hours: WeekHours): string {
  const today = kitchenNow(new Date(), hours).date;
  return date === today ? "Today" : date === addDays(today, 1) ? "Tomorrow" : formatDay(date, "short");
}

export function OrderForm({ dishes, initialDays }: { dishes: OrderDish[]; initialDays: PickupDay[] }) {
  const info = useStoreInfo();
  const router = useRouter();
  const basket = useBasket();
  const [days, setDays] = useState(initialDays);
  const [failed, setFailed] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ order: PickupConfirmationDTO; whatsapp: string; viaWhatsapp: boolean } | null>(null);
  /** WhatsApp-only ordering: the chat that was opened, and what was typed in case they come back to change it. */
  const [sent, setSent] = useState<{ href: string; name: string; notes: string; open: boolean } | null>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  /** Same key until the order changes, so a retry after a lost connection can't order twice. */
  const attempt = useRef<{ content: string; key: string } | null>(null);

  // Times go stale while the page is open: check on the minute and when the customer comes back.
  useEffect(() => {
    const load = () => {
      if (document.visibilityState !== "visible") return;
      apiClient
        .get<PickupDay[]>("/pickups/slots")
        .then(({ data }) => {
          setDays(data);
          setFailed(false);
        })
        .catch(() => setFailed(true));
    };
    if (initialDays.length === 0) load();
    const timer = window.setInterval(load, 60_000);
    document.addEventListener("visibilitychange", load);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [initialDays.length]);

  useEffect(() => {
    if (done || sent?.open) {
      window.scrollTo({ top: 0 });
      doneRef.current?.focus({ preventScroll: true });
    }
  }, [done, sent?.open]);

  if (done) {
    return (
      <div className="mx-auto w-full max-w-xl">
        <h2 ref={doneRef} tabIndex={-1} className="display text-5xl text-silver-50 outline-none sm:text-6xl">
          We have your order
        </h2>
        <p className="mt-5 mb-8 text-lg leading-relaxed">
          {done.viaWhatsapp ? "Press send in WhatsApp so we see your message. If WhatsApp didn't open, use the button below. " : ""}
          Show this at our counter, or give the name on it. You can follow it on the My order page, and cancel for free until the kitchen starts.
        </p>
        <Ticket order={done.order} print />
        <div className="mt-8 flex flex-wrap gap-4">
          <Link href="/my-order" className={btn("hot", "h-13 px-7")}>
            Follow my order
          </Link>
          <a href={done.whatsapp} target="_blank" rel="noopener noreferrer" data-wa="order" className={btn("whatsapp", "h-13 px-7")}>
            <MessageCircle className="size-5" aria-hidden="true" />
            Send it on WhatsApp
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </div>
    );
  }

  if (sent?.open) {
    return (
      <div className="mx-auto w-full max-w-xl">
        <h2 ref={doneRef} tabIndex={-1} className="display text-5xl text-silver-50 outline-none sm:text-6xl">
          Now press send in WhatsApp
        </h2>
        <p className="mt-5 text-lg leading-relaxed">Your items, quantities and total are written out in the chat. Your order reaches us when you send it, and we reply there to confirm.</p>
        <div className="mt-8 flex flex-wrap gap-4">
          <a href={sent.href} target="_blank" rel="noopener noreferrer" data-wa="order" className={btn("whatsapp", "h-13 px-7")}>
            <MessageCircle className="size-5" aria-hidden="true" />
            Open WhatsApp again
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <button type="button" onClick={() => setSent({ ...sent, open: false })} className={btn("glass", "h-13 px-7")}>
            Change my order
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            clearBasket();
            router.push("/menu");
          }}
          className="mt-6 min-h-11 font-semibold underline underline-offset-4"
        >
          I&apos;ve sent it, clear my order
        </button>
      </div>
    );
  }

  if (!basket) return <p className="min-h-80 text-lg">Opening your order…</p>;

  const { lines, missing } = orderLines(dishes, basket);
  const hasFlavours = lines.some((l) => l.section === "deals" && /pizza|pasta/i.test(l.description));
  if (lines.length === 0) {
    return (
      <div className="max-w-xl">
        <p className="text-xl">Nothing here yet. Add something from the menu, then come back to choose your pickup time.</p>
        <Link href="/menu" className={btn("hot", "mt-7 h-14 px-8 text-lg")}>
          See the menu
        </Link>
      </div>
    );
  }

  const total = lines.reduce((n, l) => n + l.price * l.qty, 0);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const isFree = (d: string, t: number) => days.some((x) => x.date === d && x.slots.some((s) => s.time === t && s.available));
  const saved = basket.slot && isFree(basket.slot.date, basket.slot.time) ? basket.slot : null;
  const firstDay = days.find((d) => d.slots.some((s) => s.available));
  const first = firstDay?.slots.find((s) => s.available);
  // The soonest time is chosen until they pick another one.
  const slot = saved ?? (firstDay && first ? { date: firstDay.date, time: first.time } : null);

  function pickTime(date: string, time: number) {
    setSlot({ date, time });
    setErrors((x) => ({ ...x, time: undefined }));
  }
  /** Another day keeps the same time when it is free, otherwise takes that day's first one. */
  function pickDay(date: string) {
    const free = days.find((d) => d.date === date)?.slots.filter((s) => s.available) ?? [];
    const next = free.find((s) => s.time === slot?.time) ?? free[0];
    if (next) pickTime(date, next.time);
  }

  function showErrors(next: Errors) {
    setErrors(next);
    const target = FOCUS_ORDER.find(([field]) => next[field]);
    if (target) document.getElementById(target[1])?.focus();
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();

    const missed: Errors = {};
    if (lines.some((l) => l.soldOut)) missed.items = "Remove the items that are sold out";
    if (text("name").length < 2) missed.name = "Enter your name";
    if (!WEBSITE_ORDERS) {
      if (Object.keys(missed).length > 0) return showErrors(missed);
      const [name, notes] = [text("name"), text("notes")];
      const href = whatsappLink(info, whatsappOrderMessage({ items: lines, total, slot, name, notes }));
      openWhatsapp(href, "order");
      setErrors({});
      return setSent({ href, name, notes, open: true });
    }
    if (!slot) missed.time = "Choose a pickup time";
    if (!text("phone")) missed.phone = "Enter your phone number";
    if (!slot || Object.keys(missed).length > 0) return showErrors(missed);

    // The order is saved either way, so it can be followed and the kitchen sees it. The tab has
    // to open now, while the tap still counts, or phones block it.
    const viaWhatsapp = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "whatsapp";
    const chat = viaWhatsapp ? window.open("", "_blank") : null;
    if (chat) chat.opener = null;

    setSaving(true);
    setErrors({});
    const phone = text("phone");
    const body: Omit<PickupCreateInput, "key"> = { items: lines.map((l) => ({ id: l.id, option: l.option, qty: l.qty })), total, date: slot.date, time: slot.time, name: text("name"), phone, notes: text("notes") };
    const content = JSON.stringify(body);
    if (attempt.current?.content !== content) attempt.current = { content, key: newKey() };
    try {
      const { data } = await apiClient.post<PickupConfirmationDTO>("/pickups", { ...body, key: attempt.current.key });
      saveLastOrder({ reference: data.reference, phone });
      const whatsapp = whatsappOrderLink(info, data, body.notes ?? "", window.location.origin);
      if (chat) chat.location.href = whatsapp;
      setDone({ order: data, whatsapp, viaWhatsapp });
      clearBasket();
    } catch (error) {
      chat?.close();
      if (!(error instanceof ApiClientError)) return showErrors({ form: "Your order wasn't sent. Check your connection and try again." });
      const field = (error.details as { field?: string } | undefined)?.field;
      const next: Errors = field ? { [field]: error.message } : Object.fromEntries(Object.entries(error.fieldErrors).map(([k, v]) => [k, v?.[0]]));
      if (next.items) router.refresh(); // prices or stock changed: show the current ones
      if (next.time) {
        setSlot(null);
        apiClient.get<PickupDay[]>("/pickups/slots").then(({ data }) => setDays(data)).catch(() => setFailed(true));
      }
      showErrors(FOCUS_ORDER.some(([f]) => next[f]) ? next : { form: error.message });
    } finally {
      setSaving(false);
    }
  }

  const legend = "mb-5 text-2xl font-bold text-silver-50";

  return (
    <form
      onSubmit={onSubmit}
      // Correcting a field clears its message.
      onInput={(e) => {
        const { name } = e.target as HTMLInputElement;
        if (name === "name" || name === "phone") setErrors((x) => (x[name] ? { ...x, [name]: undefined } : x));
      }}
      noValidate
      className="grid gap-14 lg:grid-cols-[1.6fr_1fr] lg:gap-16"
    >
      <div className="grid min-w-0 gap-14">
        <section id="items-group" tabIndex={-1} aria-labelledby="items-title" className="outline-none">
          <h2 id="items-title" className={legend}>
            What you&apos;re having
          </h2>
          <ul className="divide-y divide-ink-700">
            {lines.map((l) => (
              <li key={l.key} className="flex flex-wrap items-center gap-x-3 gap-y-3 py-4 first:pt-0 sm:gap-x-4 sm:flex-nowrap">
                {l.image ? <Image src={l.image} alt="" width={88} height={88} className="size-16 shrink-0 rounded-2xl object-cover sm:size-20 sm:rounded-3xl" /> : null}
                <div className="min-w-[45%] flex-1">
                  <h3 className="text-lg font-bold text-silver-50">{l.name}</h3>
                  <p className="tabular-nums">{l.soldOut ? "Sold out" : formatPrice(l.price * l.qty)}</p>
                </div>
                {l.soldOut ? (
                  <button type="button" onClick={() => changeQty(l.key, -l.qty)} className={btn("glass", "h-11 px-5")}>
                    Remove<span className="sr-only"> {l.name}</span>
                  </button>
                ) : (
                  <QtyControl id={l.key} name={l.name} className="ml-auto" />
                )}
              </li>
            ))}
          </ul>
          {missing.length > 0 ? (
            <p className="mt-4">
              Something you picked earlier is no longer on the menu.{" "}
              <button type="button" onClick={() => missing.forEach((key) => changeQty(key, -PICKUP_RULES.maxEach))} className="min-h-11 font-semibold text-gold-300 underline underline-offset-4">
                Clear it
              </button>
            </p>
          ) : null}
          <FieldError id="items-error" message={errors.items} />
          <Link href="/menu" className="mt-3 inline-flex min-h-11 items-center font-semibold text-gold-300 underline underline-offset-4">
            Add something else
          </Link>
        </section>

        <fieldset id="time-group" tabIndex={-1} aria-describedby="time-error" className="min-w-0 outline-none">
          <legend className={legend}>When will you collect?</legend>
          {slot ? (
            <div className="grid gap-6 sm:grid-cols-2">
              <Field id="pickup-day" label="Day">
                <Select id="pickup-day" value={slot.date} onChange={(e) => pickDay(e.target.value)}>
                  {days.map((d) => {
                    const open = d.slots.some((s) => s.available);
                    return (
                      <option key={d.date} value={d.date} disabled={!open}>
                        {dayLabel(d.date, info.hours)}
                        {open ? "" : " (full)"}
                      </option>
                    );
                  })}
                </Select>
              </Field>
              <Field id="pickup-time" label="Time">
                <Select id="pickup-time" value={slot.time} onChange={(e) => pickTime(slot.date, Number(e.target.value))}>
                  {days
                    .find((d) => d.date === slot.date)
                    ?.slots.map((s) => (
                      <option key={s.time} value={s.time} disabled={!s.available}>
                        {s.label}
                        {s.available ? "" : " (full)"}
                      </option>
                    ))}
                </Select>
              </Field>
            </div>
          ) : (
            <p className="text-lg">
              {failed ? "Pickup times didn't load." : "There are no pickup times left online."} Call{" "}
              <a href={info.telHref} className="font-semibold text-gold-300 underline underline-offset-4">
                {info.phone}
              </a>{" "}
              to order{WEBSITE_ORDERS ? "" : ", or send your order and we'll agree a time in the chat"}.
            </p>
          )}
          <FieldError id="time-error" message={errors.time} />
        </fieldset>

        <fieldset className="grid gap-6 sm:grid-cols-2">
          <legend className={legend}>Who is collecting?</legend>
          <Field id="name" label="Name" error={errors.name} className={WEBSITE_ORDERS ? undefined : "sm:col-span-2"}>
            <input id="name" name="name" defaultValue={sent?.name} autoComplete="name" maxLength={80} required aria-invalid={!!errors.name} aria-describedby="name-error" className={cn(inputCls, "h-14")} />
          </Field>
          {WEBSITE_ORDERS ? (
            <Field id="phone" label="Phone" error={errors.phone}>
              <input id="phone" name="phone" type="tel" autoComplete="tel" maxLength={24} required placeholder="0300 1234567" aria-invalid={!!errors.phone} aria-describedby="phone-error" className={cn(inputCls, "h-14")} />
            </Field>
          ) : null}
          <Field id="notes" label="Note for the kitchen" optional className="sm:col-span-2">
            {hasFlavours ? <p className="mb-3 text-gold-300">Your deal comes with pizza or pasta. Tell us the flavours you want.</p> : null}
            <textarea id="notes" name="notes" defaultValue={sent?.notes} rows={3} maxLength={300} placeholder={hasFlavours ? "One Tikka and one Fajita, please" : "No onion, sauce on the side"} className={cn(inputCls, "py-3.5")} />
          </Field>
        </fieldset>
      </div>

      <aside aria-label="Order summary" className="self-start rounded-[2rem] bg-ink-850 p-6 sm:p-8 lg:sticky lg:top-8">
        <p>
          {count} {count === 1 ? "item" : "items"}, to collect
        </p>
        <p className="mt-1 text-xl font-bold text-silver-50" aria-live="polite">
          {slot ? formatPickup(slot.date, slot.time) : WEBSITE_ORDERS ? "Choose a time" : "As soon as possible"}
        </p>
        <p className="display display-slim mt-6 text-5xl text-gold-300 tabular-nums" aria-live="polite">
          {formatPrice(total)}
        </p>
        {WEBSITE_ORDERS ? (
          <button type="submit" disabled={saving} className={btn("hot", "mt-6 h-15 w-full px-6 text-lg")}>
            {saving ? "Sending…" : "Place order"}
          </button>
        ) : null}
        <button type="submit" name="via" value="whatsapp" disabled={saving} className={btn("whatsapp", cn("h-15 w-full px-6 text-lg", WEBSITE_ORDERS ? "mt-3" : "mt-6"))}>
          <MessageCircle className="size-5.5" aria-hidden="true" />
          Order on WhatsApp
        </button>
        <FieldError id="form-error" message={errors.form} className="mt-3" />
        <p className="mt-5 leading-relaxed">
          {WEBSITE_ORDERS ? "Both ways save your order, so you can follow it on My order." : "WhatsApp opens with your whole order written out. Press send, and we reply to confirm it."} You pay at the counter. Want it delivered? Call{" "}
          <a href={info.telHref} className="whitespace-nowrap underline underline-offset-4">
            {info.phone}
          </a>
          , home delivery is free. See our{" "}
          <Link href="/terms" className="underline underline-offset-4">
            terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline underline-offset-4">
            privacy
          </Link>
          .
        </p>
        {count >= PICKUP_RULES.maxItems || errors.form ? (
          <a href={whatsappLink(info, count >= PICKUP_RULES.maxItems ? LARGE_ORDER_ENQUIRY : menuOrderMessage(lines))} target="_blank" rel="noopener noreferrer" data-wa="menu-order" className="mt-3 inline-flex min-h-11 items-center font-semibold text-silver-50 underline underline-offset-4">
            {count >= PICKUP_RULES.maxItems ? "Need more? Ask on WhatsApp" : "Not working? Message us your order"}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : null}
      </aside>
    </form>
  );
}
