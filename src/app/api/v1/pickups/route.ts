import { WEBSITE_ORDERS } from "@/content/business";
import { ok, readJson, withErrorHandling } from "@/lib/api-response";
import { AppError } from "@/lib/errors";
import { checkRateLimit } from "@/lib/route-utils";
import { sendOrderAlert } from "@/modules/pickups/pickup.notifications";
import { createPickup } from "@/modules/pickups/pickup.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Place a takeaway order. Returns only what the customer may see; staff get the rest by email. */
export const POST = withErrorHandling(async (request: Request) => {
  if (!WEBSITE_ORDERS) throw new AppError("FORBIDDEN", "We take orders on WhatsApp for now. Please send us your order there.");
  const limited = checkRateLimit(request, "pickups", 8, 10 * 60_000);
  if (limited) return limited;
  const { order, record, isNew } = await createPickup(await readJson(request));
  if (isNew) await sendOrderAlert(record);
  return ok(order, { status: isNew ? 201 : 200 });
});
