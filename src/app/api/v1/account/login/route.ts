import { ok, withErrorHandling } from "@/lib/api-response";
import { throttledLogin } from "@/lib/login-throttle";
import { setCustomerSessionCookie } from "@/lib/route-utils";
import { authenticateCustomer } from "@/modules/accounts/account.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = withErrorHandling((request: Request) =>
  throttledLogin(request, "account-login", async (body) => {
    const { account, token } = await authenticateCustomer(body);
    return setCustomerSessionCookie(ok(account), token);
  }),
);
