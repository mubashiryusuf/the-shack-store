import { z } from "zod";
import { objectIdSchema, pkrSchema, safeText, seoSchema, slugSchema, urlSchema } from "@/lib/validations";

const skuSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(2, "SKU is required")
  .max(60)
  .regex(/^[A-Z0-9][A-Z0-9-_.]*$/, "SKU may contain letters, numbers, - _ .");

const labelValueSchema = z.object({
  label: safeText(80).pipe(z.string().min(1, "Label is required")),
  value: safeText(1000).pipe(z.string().min(1, "Value is required")),
});

const nullablePrice = z
  .union([pkrSchema, z.null(), z.literal("")])
  .optional()
  .transform((v) => (v === "" || v === undefined || v === null || v === 0 ? null : v));

/** Internal IDs are generated automatically when omitted (the admin no longer manages SKUs). */
const optionalSku = z.union([skuSchema, z.literal("")]).optional().transform((v) => (v ? v : undefined));

/** An option group such as "Size" or "Flavour", with the values a customer can pick. */
export const optionGroupSchema = z.object({
  name: safeText(40).pipe(z.string().min(1, "Option name is required")),
  values: z
    .array(
      z.object({
        label: safeText(60).pipe(z.string().min(1, "Value is required")),
        description: safeText(200).optional().default(""),
      }),
    )
    .min(1, "Add at least one value")
    .max(12, "Maximum of 12 values"),
});

const variantSchema = z
  .object({
    /** Display name. Generated from `options` when the product has option groups. */
    name: safeText(120).optional().default(""),
    /** The chosen value for each option group, e.g. [{group:"Size",value:"Large"},{group:"Flavour",value:"Tikka"}]. */
    options: z
      .array(z.object({ group: safeText(40).pipe(z.string().min(1)), value: safeText(60).pipe(z.string().min(1)) }))
      .max(3)
      .optional()
      .default([]),
    sku: optionalSku,
    price: pkrSchema.refine((v) => v > 0, "Price must be greater than 0"),
    salePrice: nullablePrice,
    costPrice: nullablePrice,
    stock: z.coerce.number().int().min(0).max(1_000_000),
    isActive: z.boolean().optional().default(true),
  })
  .refine((v) => v.salePrice === null || v.salePrice < v.price, {
    message: "Sale price must be lower than price",
    path: ["salePrice"],
  });

const productBase = z.object({
  name: safeText(140).pipe(z.string().min(2, "Name is required")),
  slug: slugSchema.optional(), // auto-generated from name when omitted
  sku: optionalSku, // internal ID, auto-generated when omitted
  categoryId: objectIdSchema,
  shortDescription: safeText(300).optional().default(""),
  description: safeText(10_000).optional().default(""),
  images: z
    .array(z.object({ url: urlSchema, alt: safeText(200).optional().default("") }))
    .max(12)
    .optional()
    .default([]),
  price: pkrSchema.refine((v) => v > 0, "Price must be greater than 0"),
  salePrice: nullablePrice,
  costPrice: nullablePrice,
  stock: z.coerce.number().int().min(0).max(1_000_000).optional().default(0),
  isActive: z.boolean().optional().default(false),
  isFeatured: z.boolean().optional().default(false),
  attributes: z.array(labelValueSchema).max(40).optional().default([]),
  specifications: z.array(labelValueSchema).max(40).optional().default([]),
  optionGroups: z.array(optionGroupSchema).max(3, "Maximum of 3 option groups").optional().default([]),
  variants: z.array(variantSchema).max(60, "Maximum of 60 combinations").optional().default([]),
  seo: seoSchema,
});

function checkPrices(v: { price?: number; salePrice?: number | null }, ctx: z.RefinementCtx) {
  if (v.price !== undefined && v.salePrice != null && v.salePrice >= v.price) {
    ctx.addIssue({ code: "custom", message: "Sale price must be lower than price", path: ["salePrice"] });
  }
}
function checkVariantSkus(v: { variants?: { sku?: string }[] }, ctx: z.RefinementCtx) {
  const skus = (v.variants ?? []).map((x) => x.sku).filter((s): s is string => Boolean(s));
  if (new Set(skus).size !== skus.length) {
    ctx.addIssue({ code: "custom", message: "Variant SKUs must be unique", path: ["variants"] });
  }
}

export const productCreateSchema = productBase.superRefine(checkPrices).superRefine(checkVariantSkus);
/**
 * Stock values the admin form was loaded with. When present, stock edits are
 * applied as deltas (current + (submitted − baseline)) so units sold while the
 * form was open are never overwritten.
 */
export const stockBaselineSchema = z.object({
  stock: z.coerce.number().int().min(0),
  variants: z.record(z.string().trim().toUpperCase().max(60), z.coerce.number().int().min(0)).default({}),
});

export const productUpdateSchema = productBase
  .partial()
  .extend({ stockBaseline: stockBaselineSchema.optional() })
  .superRefine(checkPrices)
  .superRefine(checkVariantSkus);

export const productStatusSchema = z.object({
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isArchived: z.boolean().optional(),
});

export const publicProductQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().toLowerCase().max(120).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  featured: z
    .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === true || v === "true" || v === "1")),
  sort: z.enum(["newest", "price_asc", "price_desc"]).optional().default("newest"),
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(48).optional().default(12),
});

export const adminProductQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  categoryId: objectIdSchema.optional(),
  status: z.enum(["active", "inactive", "archived", "all"]).optional().default("all"),
  lowStock: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type ProductCreateInput = z.input<typeof productCreateSchema>;
export type ProductUpdateInput = z.input<typeof productUpdateSchema>;
