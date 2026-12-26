import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { refreshStore } from "@/lib/store-cache";
import { queryObject } from "@/lib/route-utils";
import { createProduct, listAdminProducts } from "@/modules/products/product.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  const { items, ...meta } = await listAdminProducts(queryObject(request));
  return ok(items, { meta });
});

export const POST = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  const saved = await createProduct(await readJson(request));
  refreshStore("menu");
  return ok(saved, { status: 201 });
});
