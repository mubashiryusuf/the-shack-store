import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { addExpense } from "@/modules/cash/cash.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  return ok(await addExpense(await readJson(request)), { status: 201 });
});
