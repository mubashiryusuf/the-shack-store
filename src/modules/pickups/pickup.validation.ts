import { z } from "zod";
import { objectIdSchema, safeText } from "@/lib/validations";
import { PICKUP_RULES, isCalendarDate } from "./pickup.rules";
import { PICKUP_STATUSES } from "./pickup.types";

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

export const pickupCreateSchema = z.object({
  /** Made by the browser once per order, so a double tap can't order twice. */
  key: z.uuid(),
  items: z
    .array(z.object({ id: objectIdSchema, option: z.string().trim().toUpperCase().max(60).optional(), qty: z.number().int().min(1).max(PICKUP_RULES.maxEach) }))
    .min(1, "Add something from the menu first")
    .max(PICKUP_RULES.maxItems)
    .refine((items) => new Set(items.map((i) => `${i.id}:${i.option ?? ""}`)).size === items.length, "The same dish is listed twice")
    .refine((items) => items.reduce((n, i) => n + i.qty, 0) <= PICKUP_RULES.maxItems, `For more than ${PICKUP_RULES.maxItems} items, message us on WhatsApp`),
  /** What the customer was shown. The server works out its own total and refuses if they differ. */
  total: z.number().int().min(0),
  date: z.string().refine(isCalendarDate, "Choose a pickup time"),
  time: z.number("Choose a pickup time").int().min(0).max(48 * 60),
  name: safeText(80).pipe(z.string().min(2, "Enter your name")),
  phone: phoneSchema,
  notes: safeText(300).optional().default(""),
});
export type PickupCreateInput = z.input<typeof pickupCreateSchema>;

export const pickupLookupSchema = z.object({
  reference: z.string().trim().toUpperCase().regex(/^TS-[A-Z0-9]{8}$/, "Check the order number, it looks like TS-7K2M9QXA"),
  phone: phoneSchema,
});

export const pickupListSchema = z.object({
  date: z.string().refine(isCalendarDate).optional().catch(undefined),
  status: z.enum(PICKUP_STATUSES).optional().catch(undefined),
});

export const pickupStatusSchema = z.object({ status: z.enum(PICKUP_STATUSES) });
