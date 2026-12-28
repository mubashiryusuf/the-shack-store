import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { createStockItem, listStock } from "@/modules/stock/stock.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  return ok(await listStock());
});

export const POST = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  return ok(await createStockItem(await readJson(request)), { status: 201 });
});
