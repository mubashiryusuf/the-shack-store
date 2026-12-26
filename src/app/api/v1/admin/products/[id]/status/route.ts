import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { refreshStore } from "@/lib/store-cache";
import type { IdParams } from "@/lib/route-utils";
import { setProductStatus } from "@/modules/products/product.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const PATCH = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  const saved = await setProductStatus(id, await readJson(request));
  refreshStore("menu");
  return ok(saved);
});
