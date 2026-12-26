import { z } from "zod";
import { AppError } from "./errors";

/** Shared Zod primitives used across modules. */
export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");
/** Whole PKR amounts only (no floating point currency). */
export const pkrSchema = z.coerce.number().int("Amount must be a whole number").min(0).max(100_000_000);
export const urlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(
    // Site-relative paths must not be protocol-relative ("//host" or "/\host"), which browsers treat as off-site.
    (v) => (/^https:\/\/[^\s/$.?#][^\s]*$/i.test(v) || (v.startsWith("/") && !/^\/[/\\]/.test(v))) && !/\s/.test(v),
    "Use an https:// URL or a site-relative path",
  );
export const optionalUrlSchema = z.union([urlSchema, z.literal("")]).optional();
export const seoSchema = z
  .object({
    title: z.string().trim().max(70).optional().default(""),
    description: z.string().trim().max(170).optional().default(""),
  })
  .default({ title: "", description: "" });
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

/** Remove ASCII control chars and angle brackets from free text. */
export function sanitizeText(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/[<>]/g, "").trim();
}
export const safeText = (max: number) => z.string().max(max).transform(sanitizeText);

/**
 * Zod 4 applies `.default()` values even inside `.partial()` schemas, so a
 * parsed PATCH body contains defaults for keys the client never sent. Keep only
 * the top-level keys that were actually present in the raw input so partial
 * updates never reset unrelated fields.
 */
export function pickProvided<T extends Record<string, unknown>>(parsed: T, raw: unknown): Partial<T> {
  if (!raw || typeof raw !== "object") return {};
  const out: Partial<T> = {};
  for (const key of Object.keys(parsed) as (keyof T)[]) {
    if (Object.prototype.hasOwnProperty.call(raw, key) && (raw as Record<PropertyKey, unknown>)[key] !== undefined) {
      out[key] = parsed[key];
    }
  }
  return out;
}

/** Throw a VALIDATION_ERROR shaped like z.flattenError() for a single field. */
export function fieldError(field: string, message: string): AppError {
  return new AppError("VALIDATION_ERROR", message, { formErrors: [], fieldErrors: { [field]: [message] } });
}

/** Parse with Zod and throw a uniform VALIDATION_ERROR on failure. */
export function parseOrThrow<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new AppError("VALIDATION_ERROR", "Please check the highlighted fields", z.flattenError(result.error));
  }
  return result.data;
}
