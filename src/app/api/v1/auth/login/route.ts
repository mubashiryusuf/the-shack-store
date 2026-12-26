import { ok, withErrorHandling } from "@/lib/api-response";
import { throttledLogin } from "@/lib/login-throttle";
import { setSessionCookie } from "@/lib/route-utils";
import { authenticate } from "@/modules/admin/admin.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = withErrorHandling((request: Request) =>
  throttledLogin(request, "login", async (body, priorFailures) => {
    // A client with no recent failures may sign in with the correct password even
    // while the account-wide lock (set by repeated failures elsewhere) is active.
    const { admin, token } = await authenticate(body, new Date(), { allowWhileLocked: priorFailures === 0 });
    return setSessionCookie(ok(admin), token);
  }),
);
