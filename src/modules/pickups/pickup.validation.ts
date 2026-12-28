import { z } from "zod";
import { objectIdSchema, safeText } from "@/lib/validations";
import { PICKUP_RULES, isCalendarDate } from "./pickup.rules";
import { discountSchema, promoCodeSchema } from "@/modules/promos/promo.validation";
import { ORDER_TYPES, PAY_METHODS, PICKUP_SOURCES, PICKUP_STATUSES } from "./pickup.types";

/** Pakistani mobile or landline, stored as digits: 0311 6666926, +92 311…, 0092 311… → 03116666926. */
export function normalizePhone(input: string): string {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("0092")) digits = digits.slice(4);
  else if (digits.startsWith("92") && digits.length >= 11) digits = digits.slice(2);
  return digits.startsWith("0") ? digits : `0${digits}`;
}

export const phoneSchema = z
  .string()
  .trim()
  .max(24)
  .transform(normalizePhone)
  .pipe(z.string().regex(/^0\d{9,10}$/, "Enter a Pakistani phone number, like 0300 1234567"));

const itemsSchema = (maxEach: number, maxItems: number, tooMany: string) =>
  z
    .array(z.object({ id: objectIdSchema, option: z.string().trim().toUpperCase().max(60).optional(), qty: z.number().int().min(1).max(maxEach) }))
    .min(1, "Add something from the menu first")
    .max(maxItems)
    .refine((items) => new Set(items.map((i) => `${i.id}:${i.option ?? ""}`)).size === items.length, "The same item is listed twice")
    .refine((items) => items.reduce((n, i) => n + i.qty, 0) <= maxItems, tooMany);

export const pickupCreateSchema = z.object({
  /** Made by the browser once per order, so a double tap can't order twice. */
  key: z.uuid(),
  items: itemsSchema(PICKUP_RULES.maxEach, PICKUP_RULES.maxItems, `For more than ${PICKUP_RULES.maxItems} items, message us on WhatsApp`),
  /** What the customer was shown. The server works out its own total and refuses if they differ. */
  total: z.number().int().min(0),
  date: z.string().refine(isCalendarDate, "Choose a pickup time"),
  time: z.number("Choose a pickup time").int().min(0).max(48 * 60),
  name: safeText(80).pipe(z.string().min(2, "Enter your name")),
  phone: phoneSchema,
  notes: safeText(300).optional().default(""),
});
export type PickupCreateInput = z.input<typeof pickupCreateSchema>;

export const paymentSchema = z.object({
  method: z.enum(PAY_METHODS, "Choose how they paid"),
  /** Cash handed over. Left out = the exact amount. */
  received: z.number("Enter the cash as a number").int().min(0).max(100_000_000).nullish(),
});
export type PaymentInput = z.input<typeof paymentSchema>;

/** An order staff add themselves. Bigger than online ones; a takeaway needs no name or phone. */
export const staffPickupSchema = z.object({
  key: z.uuid(),
  items: itemsSchema(PICKUP_RULES.staffMaxEach, PICKUP_RULES.staffMaxItems, `One order can have up to ${PICKUP_RULES.staffMaxItems} items`),
  /** What the form showed, after the discount; refused if the menu has changed since. */
  total: z.number().int().min(0),
  source: z.enum(PICKUP_SOURCES).exclude(["website"]),
  /** Left out = now, for someone at the counter. */
  slot: z.object({ date: z.string().refine(isCalendarDate, "Choose a pickup time"), time: z.number().int().min(0).max(48 * 60) }).nullish(),
  name: safeText(80).optional().default(""),
  phone: z.literal("").or(phoneSchema).optional().default(""),
  notes: safeText(300).optional().default(""),
  type: z.enum(ORDER_TYPES).optional().default("takeaway"),
  address: safeText(300).optional().default(""),
  /** Off the whole bill. Either this or a promo code. */
  discount: discountSchema.nullish(),
  promoCode: promoCodeSchema.nullish(),
  /** Left out = they pay later. */
  payment: paymentSchema.nullish(),
}).superRefine((o, ctx) => {
  if (o.type === "delivery" && !o.phone) ctx.addIssue({ code: "custom", path: ["phone"], message: "Enter a phone number for the delivery" });
  if (o.type === "delivery" && o.address.length < 5) ctx.addIssue({ code: "custom", path: ["address"], message: "Enter the delivery address" });
  if (o.discount && o.promoCode) ctx.addIssue({ code: "custom", path: ["discount"], message: "Use a discount or a promo code, not both" });
});
export type StaffPickupInput = z.input<typeof staffPickupSchema>;

export const pickupLookupSchema = z.object({
  reference: z.string().trim().toUpperCase().regex(/^TS-[A-Z0-9]{8}$/, "Check the order number, it looks like TS-7K2M9QXA"),
  phone: phoneSchema,
});

export const pickupListSchema = z.object({
  date: z.string().refine(isCalendarDate).optional().catch(undefined),
  status: z.enum(PICKUP_STATUSES).optional().catch(undefined),
  /** "1" = orders still to be paid, from any day. */
  unpaid: z.literal("1").optional().catch(undefined),
});

export const pickupStatusSchema = z.object({ status: z.enum(PICKUP_STATUSES) });
