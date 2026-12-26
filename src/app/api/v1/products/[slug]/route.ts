import { ok, withErrorHandling } from "@/lib/api-response";
import { notFound } from "@/lib/errors";
import type { SlugParams } from "@/lib/route-utils";
import { getPublicProductBySlug } from "@/modules/products/product.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (_request: Request, { params }: SlugParams) => {
  const { slug } = await params;
  const product = await getPublicProductBySlug(slug);
  if (!product) throw notFound("Product");
  return ok(product);
});
