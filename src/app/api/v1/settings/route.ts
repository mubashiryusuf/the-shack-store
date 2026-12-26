import { ok, withErrorHandling } from "@/lib/api-response";
import { getSettings } from "@/modules/settings/settings.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async () => ok(await getSettings()));
