import { ok, withErrorHandling } from "@/lib/api-response";
import { notFound } from "@/lib/errors";
import type { SlugParams } from "@/lib/route-utils";
import { getPublicCategoryBySlug } from "@/modules/categories/category.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (_request: Request, { params }: SlugParams) => {
  const { slug } = await params;
  const category = await getPublicCategoryBySlug(slug);
  if (!category) throw notFound("Category");
  return ok(category);
});
