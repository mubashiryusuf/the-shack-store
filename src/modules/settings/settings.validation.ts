import { z } from "zod";
import { HOME_DEALS_MAX, HOME_TEXT_MAX, type HomePhotoKey, type HomeTextKey } from "@/content/home";
import { objectIdSchema, optionalUrlSchema, safeText, urlSchema } from "@/lib/validations";
import { internationalDigits, parseMapPosition } from "@/content/store-info";
import { GA_ID, PIXEL_ID } from "./settings.types";

const phoneLike = z
  .string()
  .trim()
  .max(30)
  .regex(/^[+\d\s()-]*$/, "Use digits, spaces, +, - only");

const fullPhone = phoneLike.refine((v) => /^\d{10,14}$/.test(internationalDigits(v)), "Enter the full number, e.g. 0311 6666926");

/** Days run until 6 AM (see tradingNow), so opening hours stay inside one of them. */
const DAY_START = 6 * 60;
const openingDaySchema = z
  .object({ closed: z.boolean(), open: z.number("Choose an opening time").int(), close: z.number("Choose a closing time").int() })
  .superRefine((d, ctx) => {
    if (d.closed) return;
    if (d.open < DAY_START || d.open >= 24 * 60) ctx.addIssue({ code: "custom", path: ["open"], message: "The opening time can be from 6 AM" });
    else if (d.close <= d.open || d.close > 24 * 60 + DAY_START) ctx.addIssue({ code: "custom", path: ["close"], message: "The closing time can be up to 6 AM the next morning" });
  });

/** Account / wallet numbers: digits with optional spaces or dashes. */
const accountNumber = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .regex(/^[\d\s-]*$/, "Use digits only (spaces and dashes are fine)");

const homeSchema = z.object({
  text: z
    .object({
      ...(Object.fromEntries(Object.entries(HOME_TEXT_MAX).map(([key, max]) => [key, safeText(max)])) as Record<HomeTextKey, ReturnType<typeof safeText>>),
      ratingScore: z.string().trim().regex(/^([1-4](\.\d)?|5(\.0)?)?$/, "Use a number from 1 to 5, e.g. 4.8"),
      ratingCount: z.string().trim().regex(/^([1-9]\d{0,5})?$/, "Use digits only"),
    })
    .partial(),
  photos: z.object({ hero: optionalUrlSchema, sauce: optionalUrlSchema, visit: optionalUrlSchema } satisfies Record<HomePhotoKey, unknown>),
  heroCutout: z.boolean(),
  dealIds: z
    .array(objectIdSchema)
    .max(HOME_DEALS_MAX, `Choose up to ${HOME_DEALS_MAX} deals`)
    .refine((ids) => new Set(ids).size === ids.length, "A deal is listed twice"),
});

export const settingsUpdateSchema = z
  .object({
    storeName: safeText(80).pipe(z.string().min(1, "Store name is required")),
    tagline: safeText(140),
    logoUrl: optionalUrlSchema,
    contactEmail: z.union([z.literal(""), z.email("Enter a valid email").max(200)]),
    contactPhone: fullPhone,
    whatsappNumber: z.literal("").or(fullPhone),
    instagramUrl: optionalUrlSchema,
    facebookUrl: optionalUrlSchema,
    tiktokUrl: optionalUrlSchema,
    storeAddress: safeText(500).pipe(z.string().min(5, "Enter the address")),
    locationNote: safeText(120),
    mapPosition: z
      .string()
      .trim()
      .max(2000)
      .transform((v, ctx) => {
        const at = parseMapPosition(v);
        if (at) return `${at.lat}, ${at.lng}`;
        ctx.addIssue({ code: "custom", message: "Paste the two numbers from Google Maps, e.g. 31.4582, 74.1893" });
        return z.NEVER;
      }),
    openingHours: z.array(openingDaySchema).length(7),
    hoursConfirmed: z.boolean(),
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
    home: homeSchema,
    seoTitle: safeText(70),
    seoDescription: safeText(170),
    // Google shows a whole <meta> tag to copy, so that is accepted too.
    googleVerification: z
      .string()
      .trim()
      .max(300)
      .transform((v) => /content="([^"]*)"/.exec(v)?.[1] ?? v)
      .pipe(z.union([z.literal(""), z.string().regex(/^[\w-]{20,100}$/, "Paste the code from Search Console → HTML tag")])),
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
