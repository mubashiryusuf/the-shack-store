import { ok, withErrorHandling } from "@/lib/api-response";
import { assertSameOrigin, readCookie } from "@/lib/admin-session";
import { CUSTOMER_SESSION_COOKIE, verifyCustomerSession } from "@/lib/auth";
import { env } from "@/lib/env";
import { clearCustomerSessionCookie } from "@/lib/route-utils";
import { revokeCustomerSessions } from "@/modules/accounts/account.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Clears the cookie and revokes every session of the account. Always succeeds. */
export const POST = withErrorHandling(async (request: Request) => {
  assertSameOrigin(request);
  const payload = await verifyCustomerSession(readCookie(request, CUSTOMER_SESSION_COOKIE), env.authSecret);
  if (payload) await revokeCustomerSessions(payload.sub);
  return clearCustomerSessionCookie(ok({ loggedOut: true as const }));
});
