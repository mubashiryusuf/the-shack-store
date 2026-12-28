import { z } from "zod";
import { objectIdSchema, safeText } from "@/lib/validations";
import { BASKET_KEY } from "@/components/order/basket-key";
import { isCalendarDate } from "@/modules/pickups/pickup.rules";
import { STOCK_UNITS } from "./stock.types";

const amount = z.number("Enter a number").min(0, "Can't be below 0").max(1_000_000).transform((n) => Math.round(n * 1000) / 1000);
const some = amount.pipe(z.number().positive("Enter more than 0"));
const name = safeText(60).pipe(z.string().min(2, "Enter a name"));

export const stockItemSchema = z.object({ name, unit: z.enum(STOCK_UNITS, "Choose a unit"), qty: amount.optional().default(0), lowAt: amount.optional().default(0) });
export type StockItemInput = z.input<typeof stockItemSchema>;

/** The unit stays: every number already saved for the item is in it. */
export const stockItemEditSchema = z.object({ name, lowAt: amount });

const note = safeText(200).optional().default("");
export const stockMoveSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("purchase"),
    qty: some,
    /** PKR for all of it. */
    cost: z.number("Enter what you paid").int("Use whole rupees").min(0).max(100_000_000),
    supplier: safeText(80).optional().default(""),
    fromDrawer: z.boolean().optional().default(false),
    date: z.string().refine(isCalendarDate, "Choose a date").optional(),
    note,
  }),
  z.object({ type: z.literal("use"), qty: some, note }),
  z.object({ type: z.literal("waste"), qty: some, note }),
  /** `qty` is what is really on the shelf. */
  z.object({ type: z.literal("count"), qty: amount, note }),
]);
export type StockMoveInput = z.input<typeof stockMoveSchema>;

export const recipeSchema = z.object({
  /** One dish, or several sizes that use the same. */
  keys: z.array(z.string().regex(BASKET_KEY)).min(1).max(60),
  lines: z
    .array(z.object({ itemId: objectIdSchema, qty: some }))
    .max(30)
    .refine((l) => new Set(l.map((x) => x.itemId)).size === l.length, "The same item is listed twice"),
});
