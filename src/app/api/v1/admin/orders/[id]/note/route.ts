import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import type { IdParams } from "@/lib/route-utils";
import { updateAdminNote } from "@/modules/orders/order.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const PATCH = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  return ok(await updateAdminNote(id, await readJson(request)));
});
