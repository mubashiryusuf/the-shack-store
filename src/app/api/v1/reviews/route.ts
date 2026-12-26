import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/route-utils";
import { submitReviews } from "@/modules/reviews/review.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Submit reviews for a verified order. Saved as pending until an admin approves them. */
export const POST = withErrorHandling(async (request: Request) => {
  const limited = checkRateLimit(request, "review-submit", 5, 60 * 60_000);
  if (limited) return limited;
  return ok(await submitReviews(await readJson(request)), { status: 201 });
});
