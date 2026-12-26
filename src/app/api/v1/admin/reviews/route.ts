import { ok, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { queryObject } from "@/lib/route-utils";
import { listAdminReviews } from "@/modules/reviews/review.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  const { items, counts, ...meta } = await listAdminReviews(queryObject(request));
  return ok({ items, counts }, { meta });
});
