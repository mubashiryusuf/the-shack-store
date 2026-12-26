import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { queryObject } from "@/lib/route-utils";
import { createStaffPickup, listPickups } from "@/modules/pickups/pickup.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  return ok(await listPickups(queryObject(request)));
});

/** Staff add an order themselves: at the counter, from WhatsApp or from a call. */
export const POST = withErrorHandling(async (request: Request) => {
  const admin = await requireAdminApi(request);
  const { record, isNew } = await createStaffPickup(await readJson(request), admin.name);
  return ok(record, { status: isNew ? 201 : 200 });
});
