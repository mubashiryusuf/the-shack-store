import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "./auth";
import { env } from "./env";
import { AppError } from "./errors";
import { getAdminForSession } from "@/modules/admin/admin.service";
import type { AdminUserDTO } from "@/modules/admin/admin.types";

/**
 * Next.js-specific session glue (server-only). Services stay framework-free;
 * this file and the route handlers are the only places that touch cookies.
 */

async function adminFromToken(token: string | undefined): Promise<AdminUserDTO | null> {
  if (!token) return null;
  const payload = await verifySession(token, env.authSecret);
  if (!payload) return null;
  return getAdminForSession(payload);
}

/** Current admin for Server Components / layouts. Returns null when not signed in or the session was revoked. */
export async function getCurrentAdmin(): Promise<AdminUserDTO | null> {
  const store = await cookies();
  return adminFromToken(store.get(SESSION_COOKIE)?.value);
}

/** Read one cookie from a raw Cookie header (works with plain Request objects, e.g. in tests). */
export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) {
      const value = part.slice(index + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return undefined;
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function requestHost(request: Request): string {
  return (
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host") ||
    new URL(request.url).host
  ).toLowerCase();
}

/**
 * CSRF defence for state-changing requests: the Origin (or, failing that, the
 * Referer) must point at this host. Complements the SameSite=Lax cookie.
 */
export function assertSameOrigin(request: Request): void {
  if (SAFE_METHODS.has(request.method.toUpperCase())) return;
  const source = request.headers.get("origin") || request.headers.get("referer");
  let sourceHost: string | null = null;
  if (source && source !== "null") {
    try {
      sourceHost = new URL(source).host.toLowerCase();
    } catch {
      sourceHost = null;
    }
  }
  if (!sourceHost || sourceHost !== requestHost(request)) {
    throw new AppError("FORBIDDEN", "Cross-site request blocked");
  }
}

/**
 * Authenticate an admin API request from its session cookie (checked against
 * the DB: active + sessionVersion). Throws UNAUTHORIZED / FORBIDDEN.
 */
export async function requireAdminApi(request: Request): Promise<AdminUserDTO> {
  const admin = await adminFromToken(readCookie(request, SESSION_COOKIE));
  if (!admin) throw new AppError("UNAUTHORIZED", "Please sign in to continue");
  assertSameOrigin(request);
  return admin;
}
