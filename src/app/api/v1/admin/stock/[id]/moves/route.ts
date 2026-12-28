import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import type { IdParams } from "@/lib/route-utils";
import { listMoves, moveStock } from "@/modules/stock/stock.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  return ok(await listMoves(id));
});

export const POST = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  return ok(await moveStock(id, await readJson(request)), { status: 201 });
});
