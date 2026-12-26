import { z } from "zod";
import { objectIdSchema, sanitizeText } from "@/lib/validations";
import { trackOrderSchema } from "@/modules/orders/order.validation";
import { REVIEW_STATUSES } from "./review.types";

/** Plain text only: no tags, control characters or links (links are the usual spam payload). */
function cleanReviewText(value: string): string {
  return sanitizeText(value.replace(/\bhttps?:\/\/\S+|\bwww\.\S+/gi, "")).replace(/\s{3,}/g, "  ");
}

/** Same check as Track Order: order number + phone used at checkout. */
export const reviewLookupSchema = trackOrderSchema;

export const reviewItemSchema = z.object({
  productId: objectIdSchema,
  rating: z.coerce.number().int().min(1, "Pick a star rating").max(5, "Pick a star rating"),
  body: z
    .string()
    .max(1000, "Keep it under 1000 characters")
    .transform(cleanReviewText)
    .pipe(z.string().min(10, "Write a few words about it (at least 10 characters)")),
});

export const reviewSubmitSchema = trackOrderSchema.extend({
  name: z.string().max(60).transform(sanitizeText).pipe(z.string().min(2, "Enter your name")),
  city: z.string().max(60).transform(sanitizeText).optional().default(""),
  /** Honeypot: hidden from people, filled in by bots. */
  website: z.string().max(200).optional().default(""),
  reviews: z.array(reviewItemSchema).min(1, "Rate at least one product").max(20),
});

export const adminReviewQuerySchema = z.object({
  status: z.enum(REVIEW_STATUSES).optional().default("pending"),
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
});

export const adminReviewUpdateSchema = z.object({ status: z.enum(REVIEW_STATUSES) });
