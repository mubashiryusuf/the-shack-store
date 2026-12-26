import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireCustomerApi } from "@/lib/customer-session";
import { checkRateLimit, setCustomerSessionCookie } from "@/lib/route-utils";
import { changeCustomerPassword } from "@/modules/accounts/account.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Change password; other sessions are revoked and this browser gets a fresh cookie. */
export const POST = withErrorHandling(async (request: Request) => {
  const limited = checkRateLimit(request, "account-password", 10, 15 * 60_000);
  if (limited) return limited;
  const customer = await requireCustomerApi(request);
  const { account, token } = await changeCustomerPassword(customer.id, await readJson(request));
  return setCustomerSessionCookie(ok(account), token);
});
