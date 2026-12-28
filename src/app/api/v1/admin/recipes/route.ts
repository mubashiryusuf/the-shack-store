import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { saveRecipe } from "@/modules/stock/stock.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const PUT = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  await saveRecipe(await readJson(request));
  return ok({ saved: true });
});
