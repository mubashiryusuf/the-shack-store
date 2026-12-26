import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/route-utils";
import { trackOrder } from "@/modules/orders/order.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public order tracking by order number + checkout phone. Rate limited against guessing. */
export const POST = withErrorHandling(async (request: Request) => {
  const limited = checkRateLimit(request, "order-track", 15, 15 * 60_000);
  if (limited) return limited;
  return ok(await trackOrder(await readJson(request)));
});
