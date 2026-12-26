import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import type { IdParams } from "@/lib/route-utils";
import { getOrderById, updatePaymentStatus } from "@/modules/orders/order.service";
import { sendPaymentStatusEmail } from "@/modules/orders/order.status-emails";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Change the payment status; the customer is emailed when it is verified or rejected. */
export const PATCH = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  const before = await getOrderById(id);
  const order = await updatePaymentStatus(id, await readJson(request));
  await sendPaymentStatusEmail(order, before.paymentStatus);
  return ok(order);
});
