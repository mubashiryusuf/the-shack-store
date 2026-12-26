import { ok, withErrorHandling } from "@/lib/api-response";
import { listPublicCategories } from "@/modules/categories/category.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async () => ok(await listPublicCategories()));
