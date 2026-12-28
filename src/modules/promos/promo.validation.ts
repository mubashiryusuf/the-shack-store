import { z } from "zod";
import { isCalendarDate } from "@/modules/pickups/pickup.rules";
import { DISCOUNT_KINDS } from "./promo.types";

const value = z.number("Enter a number").int("Use a whole number").min(1, "Enter more than 0").max(1_000_000);
const upTo100 = (d: { kind: string; value: number }) => d.kind !== "percent" || d.value <= 100;
const TOO_MUCH = { path: ["value"], message: "A percentage can't be more than 100" };

export const discountSchema = z.object({ kind: z.enum(DISCOUNT_KINDS), value }).refine(upTo100, TOO_MUCH);

export const promoCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{3,20}$/, "Use 3 to 20 letters and numbers, no spaces");

const day = z.literal("").or(z.string().refine(isCalendarDate, "Choose a date")).optional().default("");

export const promoSchema = z
  .object({ code: promoCodeSchema, kind: z.enum(DISCOUNT_KINDS), value, minOrder: z.number("Enter a number").int().min(0).max(1_000_000).optional().default(0), from: day, to: day })
  .refine(upTo100, TOO_MUCH)
  .refine((p) => !p.from || !p.to || p.from <= p.to, { path: ["to"], message: "The last day is before the first" });
export type PromoInput = z.input<typeof promoSchema>;

export const promoSwitchSchema = z.object({ isActive: z.boolean() });
