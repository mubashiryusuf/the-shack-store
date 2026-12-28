import { randomInt } from "node:crypto";
import { duplicateKeyField, isDuplicateKeyError } from "@/lib/db-errors";
import { AppError, conflict, notFound } from "@/lib/errors";
import { storeInfo } from "@/content/store-info";
import { fieldError, objectIdSchema, parseOrThrow } from "@/lib/validations";
import { findProductsByIds } from "@/modules/products/product.repository";
import { effectivePrice } from "@/modules/products/product.types";
import { applyStock, planStock, returnStock } from "@/modules/stock/stock.service";
import { getSettings } from "@/modules/settings/settings.service";
import { resolveDiscount } from "@/modules/promos/promo.service";
import type { PickupDoc } from "./pickup.model";
import { findPickupById, findPickupByKey, findPickupByReference, findPickups, insertPickup, markRefunded, movePickup, occupySlot, releaseSlot, reserveSlot, savePayment, takenSlots } from "./pickup.repository";
import { isPickable, pickupDates, pickupDays, slotsForDate, tradingNow } from "./pickup.rules";
import { OPEN_STATUSES, isPaid, isSale, nextStatuses, statusLabel, type PickupConfirmationDTO, type PickupDTO, type PickupDay, type PickupItem, type PickupStatus } from "./pickup.types";
import { paymentSchema, pickupCreateSchema, pickupListSchema, pickupLookupSchema, pickupStatusSchema, staffPickupSchema, type PaymentInput } from "./pickup.validation";

// No 0/O, 1/I/L: order numbers get read out at the counter.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
function newReference(): string {
  return `TS-${Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;
}

function toConfirmation(p: PickupDoc): PickupConfirmationDTO {
  return {
    reference: p.reference,
    date: p.date,
    time: p.time,
    name: p.name,
    items: p.items.map(({ productId, name, price, qty }) => ({ productId, name, price, qty })),
    total: p.total,
    status: p.status,
    canCancel: p.status === "received",
  };
}

function toPickupDTO(p: PickupDoc): PickupDTO {
  return {
    ...toConfirmation(p),
    id: String(p._id),
    phone: p.phone ?? "",
    notes: p.notes ?? "",
    source: p.source ?? "website",
    createdBy: p.createdBy ?? "",
    type: p.type ?? "takeaway",
    address: p.address ?? "",
    subtotal: p.subtotal ?? p.total,
    discount: p.discount ?? 0,
    discountLabel: p.discountLabel ?? "",
    paid: isPaid(p),
    payMethod: p.payMethod ?? "",
    cashReceived: p.cashReceived ?? null,
    createdAt: new Date(p.createdAt).toISOString(),
  };
}

// ─── Customers ──────────────────────────────────────────────────────────────

/** Opening hours from Admin → Settings, read live. */
const openingHours = async () => storeInfo(await getSettings()).hours;

export async function getPickupDays(now = new Date()): Promise<PickupDay[]> {
  const hours = await openingHours();
  return pickupDays(await takenSlots(pickupDates(now, hours)), now, hours);
}

/** Looks dishes up again on the server: the browser only says which and how many. */
async function priceItems(wanted: { id: string; option?: string; qty: number }[]): Promise<PickupItem[]> {
  const products = new Map((await findProductsByIds([...new Set(wanted.map((w) => w.id))])).map((p) => [String(p._id), p]));
  return wanted.map(({ id, option, qty }) => {
    const p = products.get(id);
    if (!p || !p.isActive || p.isArchived || p.stock <= 0) {
      throw conflict(p ? `${p.name} has just sold out. Remove it to carry on.` : "An item in your order is no longer on the menu.", { field: "items" });
    }
    // A dish with sizes is ordered by size, and only a dish with sizes is.
    if (p.variants.length === 0 && !option) return { productId: id, name: p.name, price: effectivePrice(p), qty, cost: p.costPrice ?? null };
    const v = p.variants.find((x) => x.sku === option);
    if (!v || !v.isActive || v.stock <= 0) {
      throw conflict(v ? `${p.name}, ${v.name} has just sold out. Remove it to carry on.` : `The choices for ${p.name} have changed. Remove it and add it again.`, { field: "items" });
    }
    return { productId: id, name: `${p.name}, ${v.name}`, price: effectivePrice(v), qty, option: v.sku, cost: v.costPrice ?? null };
  });
}

const UNPAID = { paid: false, payMethod: "", cashReceived: null, paidDate: "" } as const;

/** What a payment sets on the order. `received` only matters for cash. */
function paymentFields(total: number, { method, received }: PaymentInput, date: string) {
  if (method === "cash" && received != null && received < total) throw fieldError("received", "That is less than the total.");
  return { paid: true, payMethod: method, cashReceived: method === "cash" ? (received ?? total) : null, paidDate: date };
}

/** Stores a new order under an order number nobody else has, and takes what it uses out of the stock. */
async function insertNew(fields: Omit<PickupDoc, "_id" | "createdAt" | "updatedAt" | "reference" | "status" | "stockUsed" | "refundDate">): Promise<PickupDoc> {
  const { items, used } = await planStock(fields.items);
  for (let attempt = 0; ; attempt++) {
    try {
      const doc = await insertPickup({ ...fields, items, stockUsed: used, refundDate: "", reference: newReference(), status: "received" });
      await applyStock(used, doc.reference);
      return doc;
    } catch (error) {
      if (!isDuplicateKeyError(error) || duplicateKeyField(error) !== "reference" || attempt >= 3) throw error;
    }
  }
}

export async function createPickup(input: unknown, now = new Date()): Promise<{ order: PickupConfirmationDTO; record: PickupDTO; isNew: boolean }> {
  const { items: wanted, total: shown, ...data } = parseOrThrow(pickupCreateSchema, input);

  const result = (doc: PickupDoc, isNew: boolean) => ({ order: toConfirmation(doc), record: toPickupDTO(doc), isNew });
  /** The same order sent again. The phone must match too, so a key alone reveals nothing. */
  const repeat = async () => {
    const doc = await findPickupByKey(data.key);
    return doc && doc.phone === data.phone ? result(doc, false) : null;
  };
  const earlier = await repeat();
  if (earlier) return earlier;

  const items = await priceItems(wanted);
  const total = items.reduce((n, i) => n + i.price * i.qty, 0);
  if (total !== shown) throw conflict("A price on the menu has just changed. Check the new total and order again.", { field: "items" });

  if (!isPickable(data.date, data.time, now, await openingHours())) throw fieldError("time", "That pickup time has gone. Choose another one.");
  if (!(await reserveSlot(data.date, data.time))) throw conflict("That pickup time has just filled up. Choose another one.", { field: "time" });

  try {
    return result(await insertNew({ ...data, items, total, subtotal: total, discount: 0, discountLabel: "", promoCode: "", type: "takeaway", address: "", ...UNPAID, source: "website", createdBy: "" }), true);
  } catch (error) {
    await releaseSlot(data.date, data.time);
    if (isDuplicateKeyError(error)) {
      const other = await repeat(); // the other half of a double tap got in first
      if (other) return other;
    }
    throw error;
  }
}

/** Order number and phone must both match, and a miss never says which one was wrong. */
async function findOwn(input: unknown): Promise<PickupDoc> {
  const { reference, phone } = parseOrThrow(pickupLookupSchema, input);
  const doc = await findPickupByReference(reference, phone);
  if (!doc) throw new AppError("NOT_FOUND", "No order matches that number and phone.");
  return doc;
}

export async function lookupPickup(input: unknown): Promise<PickupConfirmationDTO> {
  return toConfirmation(await findOwn(input));
}

export async function cancelOwnPickup(input: unknown): Promise<PickupConfirmationDTO> {
  const doc = await findOwn(input);
  if (doc.status !== "received") throw new AppError("INVALID_TRANSITION", "The kitchen has already started, so this can't be cancelled online. Please call us.");
  return toConfirmation(await changeStatus(doc, "cancelled"));
}

// ─── Staff ──────────────────────────────────────────────────────────────────

/** One working day, everything from the current one on when no date is given, or whatever is still to be paid. */
export async function listPickups(input: unknown, now = new Date()): Promise<PickupDTO[]> {
  const { date, status, unpaid } = parseOrThrow(pickupListSchema, input);
  return (await findPickups(unpaid ? { date, unpaid: true } : { date, status, fromDate: tradingNow(now).date })).map(toPickupDTO);
}

/** An order taken at the counter, on WhatsApp or by phone, added by staff so everything is tracked in one place. */
export async function createStaffPickup(input: unknown, staffName: string, now = new Date()): Promise<{ record: PickupDTO; isNew: boolean }> {
  const { items: wanted, total: shown, slot, discount: off, promoCode, payment, ...data } = parseOrThrow(staffPickupSchema, input);
  const earlier = await findPickupByKey(data.key);
  if (earlier) return { record: toPickupDTO(earlier), isNew: false };

  const items = await priceItems(wanted);
  const subtotal = items.reduce((n, i) => n + i.price * i.qty, 0);
  const today = tradingNow(now);
  const { discount, discountLabel } = await resolveDiscount(subtotal, { discount: off, promoCode }, today.date);
  const total = subtotal - discount;
  if (total !== shown) throw conflict("A price on the menu has just changed. Check the new total and save again.", { field: "items" });
  const paid = payment ? paymentFields(total, payment, today.date) : UNPAID;

  const hours = slot && (await openingHours());
  if (slot && hours && !(pickupDates(now, hours).includes(slot.date) && slotsForDate(slot.date, hours).includes(slot.time))) throw fieldError("slot", "That pickup time isn't available. Choose another one.");
  const { date, time } = slot ?? { date: today.date, time: today.minutes };

  await occupySlot(date, time);
  try {
    return { record: toPickupDTO(await insertNew({ ...data, name: data.name || (data.type === "delivery" ? "Delivery customer" : "Walk-in customer"), address: data.type === "delivery" ? data.address : "", date, time, items, subtotal, discount, discountLabel, promoCode: promoCode ?? "", total, ...paid, createdBy: staffName.slice(0, 80) })), isNew: true };
  } catch (error) {
    await releaseSlot(date, time);
    const other = isDuplicateKeyError(error) ? await findPickupByKey(data.key) : null; // double click
    if (other) return { record: toPickupDTO(other), isNew: false };
    throw error;
  }
}

export async function setPickupStatus(id: string, input: unknown): Promise<PickupDTO> {
  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) throw notFound("Order");
  const { status } = parseOrThrow(pickupStatusSchema, input);
  const doc = await findPickupById(parsedId.data);
  if (!doc) throw notFound("Order");
  return toPickupDTO(await changeStatus(doc, status));
}

/** Takes the money for an order, or corrects how it was paid. */
export async function takePayment(id: string, input: unknown, now = new Date()): Promise<PickupDTO> {
  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) throw notFound("Order");
  const payment = parseOrThrow(paymentSchema, input);
  const doc = await findPickupById(parsedId.data);
  if (!doc) throw notFound("Order");
  const { payMethod, cashReceived, paidDate } = paymentFields(doc.total, payment, tradingNow(now).date);
  const updated = await savePayment(parsedId.data, payMethod, cashReceived, paidDate);
  if (!updated) throw new AppError("INVALID_TRANSITION", "This order was cancelled or never collected, so it can't be paid.");
  return toPickupDTO(updated);
}

async function changeStatus(doc: PickupDoc, to: PickupStatus): Promise<PickupDoc> {
  const type = doc.type ?? "takeaway";
  if (!nextStatuses(type, doc.status).includes(to)) {
    throw new AppError("INVALID_TRANSITION", `This order can't go from "${statusLabel(type, doc.status)}" to "${statusLabel(type, to)}".`);
  }
  const updated = await movePickup(String(doc._id), doc.status, to);
  if (!updated) throw conflict("This order has just been updated by someone else. Refresh to see the latest.");
  // Only the update that won gets here, so all of this happens once.
  if (to === "cancelled") {
    await releaseSlot(doc.date, doc.time);
    await returnStock(updated.stockUsed ?? [], updated.reference);
    if (updated.paid) await markRefunded(String(updated._id), tradingNow().date);
  }
  return updated;
}

export interface PickupsOverview {
  /** Still to make or hand over, earliest pickup first. */
  open: PickupDTO[];
  waiting: number;
  ordersToday: number;
  /** Today's orders that were not cancelled or left uncollected, in PKR. */
  salesToday: number;
  /** Everything sold but not paid for yet, from any day. */
  unpaid: { count: number; total: number };
}

export async function getPickupsOverview(now = new Date()): Promise<PickupsOverview> {
  const { date } = tradingNow(now);
  const [all, unpaid] = await Promise.all([listPickups({}, now), listPickups({ unpaid: "1" }, now)]);
  const today = all.filter((p) => p.date === date && isSale(p));
  return {
    open: all.filter((p) => OPEN_STATUSES.includes(p.status)),
    waiting: all.filter((p) => p.status === "received").length,
    ordersToday: today.length,
    salesToday: today.reduce((n, p) => n + p.total, 0),
    unpaid: { count: unpaid.length, total: unpaid.reduce((n, p) => n + p.total, 0) },
  };
}
