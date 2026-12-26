import { ok, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { getDashboardStats } from "@/modules/dashboard/dashboard.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  return ok(await getDashboardStats());
});
