import { SignJWT, jwtVerify } from "jose";

/**
 * Stateless session tokens (HS256 JWT) stored in an HTTP-only cookie.
 * Pure functions with no Next.js / DB dependency, so they work in proxy.ts,
 * route handlers, server components, and a future NestJS guard.
 * `ver` is compared to the account's sessionVersion so logout / password change
 * can revoke all existing sessions.
 *
 * Admin and customer sessions use different cookies AND different JWT audiences,
 * so a customer token can never be replayed as an admin token (or vice versa).
 */
export const SESSION_COOKIE = "shack_admin_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours

export const CUSTOMER_SESSION_COOKIE = "shack_customer_session";
export const CUSTOMER_SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

const ISSUER = "shack";
const ADMIN_AUDIENCE = "shack-admin";
const CUSTOMER_AUDIENCE = "shack-customer";

export type SessionPayload = { sub: string; email: string; ver: number };

function key(secret: string) {
  return new TextEncoder().encode(secret);
}

async function sign(payload: SessionPayload, secret: string, audience: string, ttlSeconds: number): Promise<string> {
  return new SignJWT({ email: payload.email, ver: payload.ver })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .setIssuer(ISSUER)
    .setAudience(audience)
    .sign(key(secret));
}

async function verify(token: string | undefined, secret: string, audience: string): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      issuer: ISSUER,
      audience,
      algorithms: ["HS256"],
    });
    if (typeof payload.sub !== "string" || typeof payload.email !== "string" || typeof payload.ver !== "number") {
      return null;
    }
    return { sub: payload.sub, email: payload.email, ver: payload.ver };
  } catch {
    return null;
  }
}

export function signSession(payload: SessionPayload, secret: string): Promise<string> {
  return sign(payload, secret, ADMIN_AUDIENCE, SESSION_TTL_SECONDS);
}

export function verifySession(token: string | undefined, secret: string): Promise<SessionPayload | null> {
  return verify(token, secret, ADMIN_AUDIENCE);
}

export function signCustomerSession(payload: SessionPayload, secret: string): Promise<string> {
  return sign(payload, secret, CUSTOMER_AUDIENCE, CUSTOMER_SESSION_TTL_SECONDS);
}

export function verifyCustomerSession(token: string | undefined, secret: string): Promise<SessionPayload | null> {
  return verify(token, secret, CUSTOMER_AUDIENCE);
}

export function sessionCookieOptions(maxAge = SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}
