import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { CUSTOMER_SESSION_COOKIE, verifyCustomerSession } from "./auth";
import { env } from "./env";
import { AppError } from "./errors";
import { assertSameOrigin, readCookie } from "./admin-session";
import { getCustomerForSession } from "@/modules/accounts/account.service";
import type { CustomerAccountDTO } from "@/modules/accounts/account.types";

/**
 * Next.js-specific glue for customer (shopper) sessions. Every lookup is
 * re-validated against the database (active account + sessionVersion).
 */

async function customerFromToken(token: string | undefined): Promise<CustomerAccountDTO | null> {
  if (!token) return null;
  const payload = await verifyCustomerSession(token, env.authSecret);
  if (!payload) return null;
  return getCustomerForSession(payload);
}

/** Signed-in customer for Server Components. Null when signed out, revoked, or the lookup fails. */
export async function getCurrentCustomer(): Promise<CustomerAccountDTO | null> {
  const store = await cookies();
  return customerFromToken(store.get(CUSTOMER_SESSION_COOKIE)?.value).catch(() => null);
}

/** For protected account pages: the signed-in customer, or a redirect to sign-in that comes back to `returnTo`. */
export async function requireCustomerPage(returnTo: string): Promise<CustomerAccountDTO> {
  const customer = await getCurrentCustomer();
  if (!customer) redirect(`/account/login?next=${encodeURIComponent(returnTo)}`);
  return customer;
}

/** Signed-in customer for a route handler, or null for guests. */
export function getCustomerFromRequest(request: Request): Promise<CustomerAccountDTO | null> {
  return customerFromToken(readCookie(request, CUSTOMER_SESSION_COOKIE));
}

/** Authenticate a customer API request (plus CSRF origin check for writes). */
export async function requireCustomerApi(request: Request): Promise<CustomerAccountDTO> {
  const customer = await getCustomerFromRequest(request);
  if (!customer) throw new AppError("UNAUTHORIZED", "Please sign in to continue");
  assertSameOrigin(request);
  return customer;
}
