import { ok, withErrorHandling } from "@/lib/api-response";
import { badRequest } from "@/lib/errors";
import { checkRateLimit } from "@/lib/route-utils";
import { assertFormData } from "@/modules/media/media.service";
import { isOrderFileKind, storeOrderFile } from "@/modules/order-files/order-file.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Customer upload for an order: multipart/form-data with `file` and `kind`
 * ("design" for a logo / reference file, "receipt" for the payment screenshot).
 * Files are private (admins only) and deleted after 3 days unless an order claims them.
 */
export const POST = withErrorHandling(async (request: Request) => {
  const limited = checkRateLimit(request, "order-files", 30, 10 * 60_000);
  if (limited) return limited;
  assertFormData(request);
  const form = await request.formData();
  const kind = form.get("kind");
  if (!isOrderFileKind(kind)) throw badRequest("Unknown upload type");
  const file = form.get("file");
  return ok(await storeOrderFile(file instanceof File ? file : null, kind), { status: 201 });
});
