import { ok, withErrorHandling } from "@/lib/api-response";
import { queryObject } from "@/lib/route-utils";
import { listPublicProducts } from "@/modules/products/product.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request) => {
  const { items, ...meta } = await listPublicProducts(queryObject(request));
  return ok(items, { meta });
});
