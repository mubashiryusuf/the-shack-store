import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { getSettings, updateSettings } from "@/modules/settings/settings.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  return ok(await getSettings());
});

export const PATCH = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  return ok(await updateSettings(await readJson(request)));
});
