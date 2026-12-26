import { z } from "zod";
import { optionalUrlSchema, safeText, seoSchema, slugSchema } from "@/lib/validations";

export const categoryCreateSchema = z.object({
  name: safeText(80).pipe(z.string().min(2, "Name is required")),
  slug: slugSchema.optional(), // auto-generated from name when omitted
  description: safeText(2000).optional().default(""),
  image: optionalUrlSchema.default(""),
  isActive: z.boolean().optional().default(false),
  sortOrder: z.coerce.number().int().min(0).max(10_000).optional().default(0),
  attributeTemplate: z.array(safeText(60).pipe(z.string().min(1))).max(30).optional().default([]),
  seo: seoSchema,
});
export const categoryUpdateSchema = categoryCreateSchema.partial();

export type CategoryCreateInput = z.input<typeof categoryCreateSchema>;
export type CategoryUpdateInput = z.input<typeof categoryUpdateSchema>;
