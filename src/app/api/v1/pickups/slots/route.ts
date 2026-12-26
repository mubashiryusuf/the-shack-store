import { ok, withErrorHandling } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/route-utils";
import { getPickupDays } from "@/modules/pickups/pickup.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Every pickup time still ahead, and whether the kitchen has room for it. */
export const GET = withErrorHandling(async (request: Request) => {
  const limited = checkRateLimit(request, "pickup-slots", 120, 60_000);
  if (limited) return limited;
  return ok(await getPickupDays());
});
