import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import type { IdParams } from "@/lib/route-utils";
import { deleteReview, updateReview } from "@/modules/reviews/review.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Approve / reject / feature on homepage. */
export const PATCH = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  return ok(await updateReview(id, await readJson(request)));
});

export const DELETE = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  return ok(await deleteReview(id));
});
