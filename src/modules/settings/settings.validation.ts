import { z } from "zod";
import { optionalUrlSchema, safeText, urlSchema } from "@/lib/validations";
import { GA_ID, PIXEL_ID } from "./settings.types";

const phoneLike = z
  .string()
  .trim()
  .max(30)
  .regex(/^[+\d\s()-]*$/, "Use digits, spaces, +, - only");

/** Account / wallet numbers: digits with optional spaces or dashes. */
const accountNumber = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .regex(/^[\d\s-]*$/, "Use digits only (spaces and dashes are fine)");

export const settingsUpdateSchema = z
  .object({
    storeName: safeText(80).pipe(z.string().min(1, "Store name is required")),
    tagline: safeText(140),
    logoUrl: optionalUrlSchema,
    contactEmail: z.union([z.literal(""), z.email("Enter a valid email").max(200)]),
    contactPhone: phoneLike,
    whatsappNumber: phoneLike,
    instagramUrl: optionalUrlSchema,
    facebookUrl: optionalUrlSchema,
    tiktokUrl: optionalUrlSchema,
    storeAddress: safeText(500),
    currency: z.literal("PKR"),
    deliveryFee: z.coerce.number().int("Whole rupees only").min(0).max(100_000),
    freeDeliveryThreshold: z
      .union([z.coerce.number().int().min(1).max(100_000_000), z.null(), z.literal("")])
      .transform((v) => (v === "" ? null : v)),
    taxEnabled: z.boolean(),
    taxRateBps: z.coerce.number().int().min(0).max(10_000),
    taxLabel: safeText(40),
    announcementEnabled: z.boolean(),
    announcementText: safeText(200),
    newsletterEnabled: z.boolean(),
    heroImageUrl: optionalUrlSchema,
    brandStoryImageUrl: optionalUrlSchema,
    socialShowcase: z
      .array(
        z.object({
          imageUrl: urlSchema,
          alt: safeText(200).optional().default(""),
          link: optionalUrlSchema.default(""),
        }),
      )
      .max(12),
    gaMeasurementId: z
      .string()
      .trim()
      .toUpperCase()
      .regex(GA_ID, "Looks like G-XXXXXXXXXX (Google Analytics → Admin → Data streams)")
      .or(z.literal("")),
    metaPixelId: z
      .string()
      .trim()
      .regex(PIXEL_ID, "Digits only, e.g. 1234567890123456 (Meta Events Manager → Data sources)")
      .or(z.literal("")),
    bankEnabled: z.boolean(),
    bankName: safeText(80),
    bankAccountTitle: safeText(100),
    bankAccountNumber: accountNumber(40),
    bankIban: z
      .string()
      .trim()
      .max(40)
      .transform((v) => v.replace(/\s+/g, "").toUpperCase())
      .pipe(
        z.union([
          z.literal(""),
          z.string().regex(/^PK\d{2}[A-Z0-9]{20}$/, "Enter a valid Pakistani IBAN (24 characters starting with PK)"),
        ]),
      ),
    bankQrUrl: optionalUrlSchema,
    easypaisaEnabled: z.boolean(),
    easypaisaTitle: safeText(100),
    easypaisaNumber: accountNumber(20),
    easypaisaQrUrl: optionalUrlSchema,
    jazzcashEnabled: z.boolean(),
    jazzcashTitle: safeText(100),
    jazzcashNumber: accountNumber(20),
    jazzcashQrUrl: optionalUrlSchema,
  })
  .partial();

export type SettingsUpdateInput = z.input<typeof settingsUpdateSchema>;
