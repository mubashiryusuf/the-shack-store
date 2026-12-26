import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import type { IdParams } from "@/lib/route-utils";
import { getOrderById, updateOrderStatus } from "@/modules/orders/order.service";
import { sendOrderStatusEmail } from "@/modules/orders/order.status-emails";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Change the order status; the customer is emailed when it is shipped or delivered. */
export const PATCH = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  const before = await getOrderById(id);
  const order = await updateOrderStatus(id, await readJson(request));
  await sendOrderStatusEmail(order, before.orderStatus);
  return ok(order);
});
