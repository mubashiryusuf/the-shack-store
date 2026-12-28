import { withErrorHandling } from "@/lib/api-response";
import { requireAdminApi } from "@/lib/admin-session";
import { queryObject } from "@/lib/route-utils";
import { exportOrders, reportRange } from "@/modules/reports/report.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: Request) => {
  await requireAdminApi(request);
  const { from, to } = reportRange(queryObject(request));
  return new Response(await exportOrders(from, to), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="the-shack-orders-${from}-to-${to}.csv"`, "Cache-Control": "no-store" },
  });
});
