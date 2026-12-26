import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { refreshStore } from "@/lib/store-cache";
import type { IdParams } from "@/lib/route-utils";
import { deleteCategory, getCategoryById, updateCategory } from "@/modules/categories/category.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  return ok(await getCategoryById(id));
});

export const PATCH = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  const saved = await updateCategory(id, await readJson(request));
  refreshStore("menu");
  return ok(saved);
});

export const DELETE = withErrorHandling(async (request: Request, { params }: IdParams) => {
  await requireAdminApi(request);
  const { id } = await params;
  await deleteCategory(id);
  refreshStore("menu");
  return ok({ deleted: true as const });
});
