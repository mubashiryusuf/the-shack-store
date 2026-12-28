import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { closeDay, setOpening } from "@/modules/cash/cash.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const PUT = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  return ok(await setOpening(await readJson(request)));
});

export const POST = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  return ok(await closeDay(await readJson(request)));
});
