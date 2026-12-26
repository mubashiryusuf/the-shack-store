import { ok, withErrorHandling } from "@/lib/api-response";
import { requireCustomerApi } from "@/lib/customer-session";
import { getCustomerOrder } from "@/modules/orders/order.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** One order of the signed-in account; another customer's order is a 404. */
export const GET = withErrorHandling(async (request: Request, { params }: { params: Promise<{ orderNumber: string }> }) => {
  const customer = await requireCustomerApi(request);
  const { orderNumber } = await params;
  return ok(await getCustomerOrder(customer.id, orderNumber));
});
