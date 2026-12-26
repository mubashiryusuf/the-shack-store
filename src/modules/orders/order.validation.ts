import { z } from "zod";
import { objectIdSchema, safeText } from "@/lib/validations";
import { CHECKOUT_PAYMENT_METHODS, ORDER_NUMBER_PATTERN, ORDER_STATUSES, PAYMENT_PLANS, PAYMENT_STATUSES } from "./order.types";

/** Public id of an uploaded order file (see order-file.service). */
const fileKeySchema = z.string().trim().regex(/^[A-Za-z0-9_-]{32}$/, "Invalid file reference");

export const CUSTOM_TEXT_MAX = 500;

/** Pakistani phone: accepts 03XXXXXXXXX, +923XXXXXXXXX, 923XXXXXXXXX, with spaces/dashes. */
export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s()-]/g, ""))
  .pipe(z.string().regex(/^(\+92|92|0)\d{9,10}$/, "Enter a valid Pakistani phone number, e.g. 03001234567"))
  // Canonical local form (03XXXXXXXXX) so the same customer is grouped and searchable consistently.
  .transform((v) => v.replace(/^(\+92|92)/, "0"));

export const cartLineSchema = z.object({
  productId: objectIdSchema,
  variantSku: z.string().trim().toUpperCase().max(60).nullable().optional().default(null),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1").max(99, "Maximum 99 per item"),
  /** Name / text or other personalisation. */
  customText: safeText(CUSTOM_TEXT_MAX).optional().default(""),
  /** Design / logo / reference file uploaded for this line. */
  designFileKey: fileKeySchema.nullable().optional().default(null),
});

export const cartSchema = z.object({
  items: z.array(cartLineSchema).min(1, "Your cart is empty").max(50),
});

export const PROVINCES = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Jammu and Kashmir",
] as const;

export const checkoutCustomerSchema = z.object({
  customerName: safeText(100).pipe(z.string().min(3, "Please enter your full name")),
  phone: phoneSchema,
  email: z.string().trim().min(1, "Email is required for your order receipt").pipe(z.email("Enter a valid email address").max(200)),
  shippingAddress: safeText(500).pipe(z.string().min(10, "Please enter your complete delivery address")),
  city: safeText(80).pipe(z.string().min(2, "City is required")),
  province: z.union([z.enum(PROVINCES), z.literal("")]).optional().default(""),
  postalCode: z
    .string()
    .trim()
    .max(12)
    .regex(/^\d{0,12}$/, "Postal code should contain digits only")
    .optional()
    .default(""),
  landmark: safeText(200).optional().default(""),
  customerNote: safeText(1000).optional().default(""),
});

export const checkoutSchema = checkoutCustomerSchema.extend({
  items: cartSchema.shape.items,
  paymentPlan: z.enum(PAYMENT_PLANS, "Choose a payment plan").optional().default("full"),
  paymentMethod: z.enum(CHECKOUT_PAYMENT_METHODS, "Choose how you paid"),
  /** Uploaded payment screenshot / receipt (required: there is no cash on delivery). */
  receiptKey: z.string({ error: "Please upload your payment screenshot" }).pipe(fileKeySchema),
  transactionRef: safeText(100).optional().default(""),
  /** Client-generated UUID per checkout attempt; prevents duplicate orders. */
  idempotencyKey: z
    .string()
    .trim()
    .min(16)
    .max(100)
    .regex(/^[A-Za-z0-9-]+$/),
});

/** Public order tracking: the order number and the phone used at checkout must both match. */
export const trackOrderSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(ORDER_NUMBER_PATTERN, "Enter your order number, e.g. TS-261114-AB12C"),
  phone: phoneSchema,
});

export const customerOrderQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});

export const orderStatusUpdateSchema = z.object({
  orderStatus: z.enum(ORDER_STATUSES),
  note: safeText(500).optional().default(""),
});
export const paymentStatusUpdateSchema = z.object({ paymentStatus: z.enum(PAYMENT_STATUSES) });
export const adminNoteSchema = z.object({ adminNote: safeText(5000) });

/** YYYY-MM-DD that is also a real calendar date (rejects 2026-02-31, 2026-13-01). */
const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, "Invalid date");
export const adminOrderQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(ORDER_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutCustomerInput = z.input<typeof checkoutCustomerSchema>;
