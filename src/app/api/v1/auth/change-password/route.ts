import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { checkRateLimit, setSessionCookie } from "@/lib/route-utils";
import { changePassword } from "@/modules/admin/admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Changes the password, revokes other sessions and re-issues this browser's cookie. */
export const POST = withErrorHandling(async (request: Request) => {
  const limited = checkRateLimit(request, "change-password", 10, 15 * 60_000);
  if (limited) return limited;
  const admin = await requireAdminApi(request);
  const { token } = await changePassword(admin.id, await readJson(request));
  return setSessionCookie(ok({ changed: true as const }), token);
});
