import { ok, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { queryObject } from "@/lib/route-utils";
import { listSubscribers } from "@/modules/newsletter/newsletter.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  const { items, ...meta } = await listSubscribers(queryObject(request));
  return ok(items, { meta });
});
