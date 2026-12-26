import { ok, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { queryObject } from "@/lib/route-utils";
import { listCustomers } from "@/modules/customers/customer.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  const { items, ...meta } = await listCustomers(queryObject(request));
  return ok(items, { meta });
});
