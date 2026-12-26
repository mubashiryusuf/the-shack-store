import { siteUrl } from "@/lib/env";
import { escapeHtml as esc, sendMail } from "@/lib/mailer";
import { formatPrice } from "@/lib/utils";
import { layout, row } from "@/modules/orders/order.notifications";
import { formatPickup } from "./pickup.rules";
import type { PickupDTO } from "./pickup.types";

/** Where new-order alerts go. Empty = no alerts, staff watch Admin → Orders. */
export const orderAlertEmail = () => process.env.ORDER_NOTIFICATION_EMAIL?.trim() || "";

export function staffOrderEmail(p: PickupDTO) {
  const url = `${siteUrl()}/admin/pickups`;
  const when = formatPickup(p.date, p.time);
  return {
    subject: `New order for ${when}: ${formatPrice(p.total)}`,
    html: layout(
      "New takeaway order",
      `<table style="width:100%;border-collapse:collapse">
${row("Pickup", esc(when))}
${p.items.map((i) => row(`${i.qty} x`, esc(i.name))).join("\n")}
${row("Total", esc(formatPrice(p.total)))}
${row("Name", esc(p.name))}
${row("Phone", `<a href="tel:${esc(p.phone)}">${esc(p.phone)}</a>`)}
${p.notes ? row("Notes", esc(p.notes)) : ""}
${row("Order number", esc(p.reference))}
</table>
<p style="margin-top:20px"><a href="${esc(url)}" style="display:inline-block;background:#d4261c;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:12px;font-weight:bold">Open orders</a></p>`,
    ),
    text: [`New order for ${when}`, ...p.items.map((i) => `${i.qty} x ${i.name}`), formatPrice(p.total), `${p.name}, ${p.phone}`, p.notes, `Order ${p.reference}`, url].filter(Boolean).join("\n"),
  };
}

/** Never throws, and waits 10 s at most: a mail problem must not lose an order. */
export async function sendOrderAlert(p: PickupDTO): Promise<void> {
  const to = orderAlertEmail();
  if (!to) return;
  const job = sendMail({ to, ...staffOrderEmail(p) }).catch((error: unknown) => console.error(`[pickups] email for ${p.reference} failed`, error));
  await Promise.race([job, new Promise<void>((resolve) => setTimeout(resolve, 10_000).unref?.())]);
}
