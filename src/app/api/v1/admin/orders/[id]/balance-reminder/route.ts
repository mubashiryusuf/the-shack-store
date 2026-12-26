import { ok, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { AppError } from "@/lib/errors";
import type { IdParams } from "@/lib/route-utils";
import { getOrderById } from "@/modules/orders/order.service";
import { canRemindBalance, sendBalanceReminderEmail } from "@/modules/orders/order.status-emails";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Email a 50% customer that their piece is ready and the balance is due. */
export const POST = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  const order = await getOrderById(id);
  if (!canRemindBalance(order)) {
    throw new AppError("BAD_REQUEST", "A balance reminder can only be sent for a 50% order whose advance is verified and balance is still due.");
  }
  return ok({ result: await sendBalanceReminderEmail(order) });
});
