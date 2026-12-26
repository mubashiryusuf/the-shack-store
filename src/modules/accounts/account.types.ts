import { z } from "zod";
import { safeText } from "@/lib/validations";
import { PROVINCES, phoneSchema } from "@/modules/orders/order.validation";

/** Client-safe: imported by the account forms and by the service. */

export interface CustomerAccountDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  shippingAddress: string;
  city: string;
  province: string;
  postalCode: string;
  createdAt: string;
}

export const CUSTOMER_PASSWORD_MIN = 8;

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address").max(200));

const newPasswordSchema = z
  .string()
  .min(CUSTOMER_PASSWORD_MIN, `Use at least ${CUSTOMER_PASSWORD_MIN} characters`)
  .max(200, "Password is too long");

const nameSchema = safeText(100).pipe(z.string().min(3, "Please enter your full name"));

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: newPasswordSchema,
});

export const customerLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(200),
});

export const profileUpdateSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
  shippingAddress: z.union([
    z.literal(""),
    safeText(500).pipe(z.string().min(10, "Please enter your complete delivery address")),
  ]),
  city: safeText(80).optional().default(""),
  province: z.union([z.enum(PROVINCES), z.literal("")]).optional().default(""),
  postalCode: z
    .string()
    .trim()
    .max(12)
    .regex(/^\d{0,12}$/, "Postal code should contain digits only")
    .optional()
    .default(""),
});

export const customerChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required").max(200),
    newPassword: newPasswordSchema,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    message: "New password must be different",
    path: ["newPassword"],
  });
