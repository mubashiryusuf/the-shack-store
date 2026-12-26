import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { assertSameOrigin } from "@/lib/admin-session";
import { checkRateLimit, setCustomerSessionCookie } from "@/lib/route-utils";
import { registerCustomer } from "@/modules/accounts/account.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Create a customer account and sign it in. */
export const POST = withErrorHandling(async (request: Request) => {
  const limited = checkRateLimit(request, "account-register", 5, 60 * 60_000);
  if (limited) return limited;
  assertSameOrigin(request);
  const { account, token } = await registerCustomer(await readJson(request));
  return setCustomerSessionCookie(ok(account, { status: 201 }), token);
});
