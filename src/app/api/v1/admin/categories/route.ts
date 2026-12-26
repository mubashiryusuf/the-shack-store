import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { refreshStore } from "@/lib/store-cache";
import { createCategory, listAdminCategories } from "@/modules/categories/category.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  return ok(await listAdminCategories());
});

export const POST = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  const saved = await createCategory(await readJson(request));
  refreshStore("menu");
  return ok(saved, { status: 201 });
});
