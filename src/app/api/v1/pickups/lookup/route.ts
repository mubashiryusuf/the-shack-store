import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/route-utils";
import { lookupPickup } from "@/modules/pickups/pickup.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST so the phone number never lands in a URL or server log. The order page checks every 30 s while open. */
export const POST = withErrorHandling(async (request: Request) => {
  const limited = checkRateLimit(request, "pickup-lookup", 80, 10 * 60_000);
  if (limited) return limited;
  return ok(await lookupPickup(await readJson(request)));
});
