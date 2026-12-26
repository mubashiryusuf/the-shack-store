import { ok, withErrorHandling } from "@/lib/api-response";
import { assertSameOrigin, readCookie } from "@/lib/admin-session";
import { SESSION_COOKIE, verifySession } from "@/lib/auth";
import { env } from "@/lib/env";
import { clearSessionCookie } from "@/lib/route-utils";
import { revokeSessions } from "@/modules/admin/admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Clears the cookie and revokes all sessions of the admin (bumps sessionVersion). Always succeeds. */
export const POST = withErrorHandling(async (request: Request) => {
  assertSameOrigin(request);
  const payload = await verifySession(readCookie(request, SESSION_COOKIE), env.authSecret);
  if (payload) await revokeSessions(payload.sub);
  return clearSessionCookie(ok({ loggedOut: true as const }));
});
