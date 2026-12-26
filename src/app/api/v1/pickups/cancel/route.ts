import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/route-utils";
import { cancelOwnPickup } from "@/modules/pickups/pickup.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A customer cancels their own order, with its number and phone, before the kitchen starts. */
export const POST = withErrorHandling(async (request: Request) => {
  const limited = checkRateLimit(request, "pickup-cancel", 10, 10 * 60_000);
  if (limited) return limited;
  return ok(await cancelOwnPickup(await readJson(request)));
});
