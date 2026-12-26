import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import type { IdParams } from "@/lib/route-utils";
import { deleteProduct, getProductById, updateProduct } from "@/modules/products/product.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  return ok(await getProductById(id));
});

export const PATCH = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  return ok(await updateProduct(id, await readJson(request)));
});

export const DELETE = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  return ok(await deleteProduct(id));
});
