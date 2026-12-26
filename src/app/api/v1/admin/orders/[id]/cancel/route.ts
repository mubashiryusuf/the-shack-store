import { z } from "zod";
import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import type { IdParams } from "@/lib/route-utils";
import { parseOrThrow, safeText } from "@/lib/validations";
import { cancelOrder } from "@/modules/orders/order.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cancelSchema = z.object({ note: safeText(500).optional() });

export const POST = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  const { note } = parseOrThrow(cancelSchema, await readJson(request));
  return ok(await cancelOrder(id, note));
});
