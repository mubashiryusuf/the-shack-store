import { ok, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import type { IdParams } from "@/lib/route-utils";
import { undoPurchase } from "@/modules/stock/stock.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const DELETE = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  await undoPurchase(id);
  return ok({ id });
});
