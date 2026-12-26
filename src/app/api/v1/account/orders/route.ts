import { ok, withErrorHandling } from "@/lib/api-response";
import { requireCustomerApi } from "@/lib/customer-session";
import { queryObject } from "@/lib/route-utils";
import { listCustomerOrders } from "@/modules/orders/order.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Orders placed from the signed-in account, newest first. */
export const GET = withErrorHandling(async (request: Request) => {
  const customer = await requireCustomerApi(request);
  const { items, ...meta } = await listCustomerOrders(customer.id, queryObject(request));
  return ok(items, { meta });
});
