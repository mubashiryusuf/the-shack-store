import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/route-utils";
import { subscribe } from "@/modules/newsletter/newsletter.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = withErrorHandling(async (request: Request) => {
  const limited = checkRateLimit(request, "newsletter", 5, 10 * 60_000);
  if (limited) return limited;
  return ok(await subscribe(await readJson(request)));
});
