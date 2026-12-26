import { ok, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { queryObject } from "@/lib/route-utils";
import { listAdminOrders } from "@/modules/orders/order.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  const { items, ...meta } = await listAdminOrders(queryObject(request));
  return ok(items, { meta });
});
