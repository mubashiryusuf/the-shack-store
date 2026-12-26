/** Pure helpers safe for both server and client code. */

export const STORE_TIMEZONE = "Asia/Karachi";

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

/** Format an integer PKR amount, e.g. 12500 → "Rs 12,500". */
export function formatPrice(amount: number, currency = "PKR"): string {
  const formatted = new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 }).format(amount);
  return currency === "PKR" ? `Rs ${formatted}` : `${currency} ${formatted}`;
}

export function formatDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: STORE_TIMEZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function formatDate(value: string | Date): string {
  return new Intl.DateTimeFormat("en-PK", { timeZone: STORE_TIMEZONE, dateStyle: "medium" }).format(new Date(value));
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Validate a post-login redirect target. The value is normalised first (dot
 * segments, backslashes) and must stay on this site inside /admin, excluding the
 * login page itself. Returns a safe same-origin path or null.
 */
export function safeAdminRedirect(next: string | null | undefined): string | null {
  const url = parseSameOriginPath(next);
  if (!url) return null;
  const path = url.pathname;
  if (!(path === "/admin" || path.startsWith("/admin/")) || path.startsWith("/admin/login")) return null;
  return `${path}${url.search}${url.hash}`;
}

/**
 * Post-sign-in redirect target for customer accounts: an on-site storefront
 * path only (never /admin, /api, another origin, or the sign-in pages themselves).
 */
export function safeAccountRedirect(next: string | null | undefined): string | null {
  const url = parseSameOriginPath(next);
  if (!url) return null;
  const path = url.pathname;
  if (path.startsWith("/admin") || path.startsWith("/api") || path === "/account/login" || path === "/account/register") return null;
  return `${path}${url.search}`;
}

/** Parse a site-relative path, rejecting anything that would leave this origin ("//host", "/\host", absolute URLs). */
function parseSameOriginPath(next: string | null | undefined): URL | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  try {
    const base = "http://the-shack.invalid";
    const url = new URL(next, base);
    return url.origin === base ? url : null;
  } catch {
    return null;
  }
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
