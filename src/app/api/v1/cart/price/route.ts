import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/route-utils";
import { priceCart } from "@/modules/orders/order.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = withErrorHandling(async (request: Request) => {
  // Generous limit: the cart page re-prices on every quantity change.
  const limited = checkRateLimit(request, "cart-price", 120, 60_000);
  if (limited) return limited;
  return ok(await priceCart(await readJson(request)));
});
