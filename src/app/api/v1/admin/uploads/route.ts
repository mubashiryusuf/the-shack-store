import { ok, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { checkRateLimit } from "@/lib/route-utils";
import { assertFormData, storeUpload } from "@/modules/media/media.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin image upload: multipart/form-data with a single `file` field. Returns the image URL to save on a product/service. */
export const POST = withErrorHandling(async (request: Request) => {
  const limited = checkRateLimit(request, "admin-upload", 120, 10 * 60_000);
  if (limited) return limited;
  await requireAdminApi(request);
  assertFormData(request);
  const form = await request.formData();
  const file = form.get("file");
  return ok(await storeUpload(file instanceof File ? file : null), { status: 201 });
});
