import type { NextResponse } from "next/server";
import { fail } from "./api-response";
import { CUSTOMER_SESSION_COOKIE, CUSTOMER_SESSION_TTL_SECONDS, SESSION_COOKIE, sessionCookieOptions } from "./auth";
import { clientIp, rateLimit } from "./rate-limit";

/** Small helpers shared by /api/v1 route handlers (Next-specific glue). */

/** Query string as a plain object for Zod parsing in services. */
export function queryObject(request: Request): Record<string, string> {
  return Object.fromEntries(new URL(request.url).searchParams);
}

/** Returns a 429 response (with Retry-After) when the client exceeded the limit, otherwise null. */
export function checkRateLimit(request: Request, bucket: string, limit: number, windowMs: number): Response | null {
  const result = rateLimit(`${bucket}:${clientIp(request.headers)}`, limit, windowMs);
  if (result.allowed) return null;
  const response = fail(429, "RATE_LIMITED", "Too many requests. Please wait a moment and try again.");
  response.headers.set("Retry-After", String(result.retryAfterSeconds));
  return response;
}

export function setSessionCookie(response: NextResponse, token: string): NextResponse {
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
  return response;
}

export function setCustomerSessionCookie(response: NextResponse, token: string): NextResponse {
  response.cookies.set(CUSTOMER_SESSION_COOKIE, token, sessionCookieOptions(CUSTOMER_SESSION_TTL_SECONDS));
  return response;
}

export function clearCustomerSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set(CUSTOMER_SESSION_COOKIE, "", sessionCookieOptions(0));
  return response;
}

export type IdParams = { params: Promise<{ id: string }> };
export type SlugParams = { params: Promise<{ slug: string }> };
