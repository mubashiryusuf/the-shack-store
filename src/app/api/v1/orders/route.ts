import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { getCustomerFromRequest } from "@/lib/customer-session";
import { checkRateLimit } from "@/lib/route-utils";
import { placeOrder } from "@/modules/orders/order.service";
import { sendOrderPlacedEmails } from "@/modules/orders/order.notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Place an advance-payment order (100% or 50% advance, payment receipt
 * uploaded first via POST /order-files). Guests and signed-in customers both
 * use this endpoint; a signed-in customer's order is linked to their account
 * (id taken from the session cookie, never from the body). Sends the customer
 * receipt and staff alert emails, then returns only the customer-safe OrderConfirmationDTO.
 */
export const POST = withErrorHandling(async (request: Request) => {
  const limited = checkRateLimit(request, "orders", 10, 10 * 60_000);
  if (limited) return limited;
  // A failed session lookup must never block a sale: fall back to guest checkout.
  const customer = await getCustomerFromRequest(request).catch(() => null);
  const { order, record, duplicate } = await placeOrder(await readJson(request), { customerId: customer?.id ?? null });
  if (!duplicate) await sendOrderPlacedEmails(record);
  return ok(order, { status: duplicate ? 200 : 201 });
});
