import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/route-utils";
import { lookupReviewOrder } from "@/modules/reviews/review.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Verify order number + checkout phone and list the order's products to review. */
export const POST = withErrorHandling(async (request: Request) => {
  const limited = checkRateLimit(request, "review-lookup", 15, 15 * 60_000);
  if (limited) return limited;
  return ok(await lookupReviewOrder(await readJson(request)));
});
