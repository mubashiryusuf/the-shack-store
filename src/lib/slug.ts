import { slugify } from "./utils";

/**
 * Generate a unique slug from `source`, suffixing -2, -3, ... while `exists`
 * reports a collision. `fallback` is used when the source has no slug-able
 * characters (e.g. a name written entirely in Urdu script).
 */
export async function generateUniqueSlug(
  source: string,
  exists: (slug: string) => Promise<boolean>,
  fallback: string,
): Promise<string> {
  const base = (slugify(source) || fallback).slice(0, 110);
  if (!(await exists(base))) return base;
  for (let n = 2; n < 1000; n++) {
    const candidate = `${base}-${n}`;
    if (!(await exists(candidate))) return candidate;
  }
  // Practically unreachable; fall back to a random suffix.
  return `${base}-${Date.now().toString(36)}`;
}
