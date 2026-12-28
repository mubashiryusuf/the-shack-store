import { siteUrl } from "@/lib/env";
import { escapeHtml as esc, sendMail } from "@/lib/mailer";
import { formatDateTime, formatPrice } from "@/lib/utils";
import { BUSINESS, whatsappLink } from "@/content/business";
import { DEFAULT_STORE_INFO } from "@/content/store-info"; // TODO: read Admin → Settings before ONLINE_CHECKOUT is switched on again
import { itemLine, orderWhatsAppMessage, planSummary } from "./order.messages";
import { PAYMENT_METHOD_LABELS, type OrderDTO } from "./order.types";

/** Where staff alerts go. Empty = no alerts are sent. */
export function adminOrderEmail(): string {
  return process.env.ORDER_NOTIFICATION_EMAIL?.trim() || "";
}

const fileUrl = (key: string) => `${siteUrl()}/admin/files/${encodeURIComponent(key)}`;

export function layout(title: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<div style="max-width:600px;margin:0 auto;padding:24px">
<div style="background:#d4261c;color:#ffffff;padding:18px 24px;border-radius:12px 12px 0 0;font-size:18px;font-weight:bold;letter-spacing:.5px">${esc(BUSINESS.name)}</div>
<div style="background:#ffffff;padding:24px;border-radius:0 0 12px 12px;line-height:1.55;font-size:14px">
<h1 style="font-size:20px;margin:0 0 16px">${esc(title)}</h1>
${body}
</div>
<p style="font-size:12px;color:#71717a;text-align:center;margin-top:16px">${esc(BUSINESS.name)} · ${esc(BUSINESS.address)}, ${esc(BUSINESS.city)} · ${esc(BUSINESS.phone)}</p>
</div></body></html>`;
}

export function row(label: string, value: string): string {
  return `<tr><td style="padding:6px 0;color:#71717a;width:42%;vertical-align:top">${esc(label)}</td><td style="padding:6px 0;vertical-align:top">${value}</td></tr>`;
}

export function itemsTable(order: OrderDTO, admin: boolean): string {
  const rows = order.items
    .map((item) => {
      const extra: string[] = [];
      if (item.customText) extra.push(`Text: <strong>${esc(item.customText)}</strong>`);
      if (item.designFile) {
        extra.push(
          admin
            ? `Design file: <a href="${esc(fileUrl(item.designFile.key))}">${esc(item.designFile.name)}</a>`
            : `Design file: ${esc(item.designFile.name)}`,
        );
      }
      return `<tr>
<td style="padding:10px 0;border-bottom:1px solid #e4e4e7;vertical-align:top">${esc(itemLine(item))}${extra.length ? `<div style="font-size:13px;color:#52525b;margin-top:4px">${extra.join("<br>")}</div>` : ""}</td>
<td style="padding:10px 0;border-bottom:1px solid #e4e4e7;text-align:right;vertical-align:top;white-space:nowrap">${esc(formatPrice(item.lineTotal, order.currency))}</td>
</tr>`;
    })
    .join("");
  const money = (n: number) => esc(formatPrice(n, order.currency));
  return `<table style="width:100%;border-collapse:collapse;margin:8px 0 16px">${rows}
<tr><td style="padding:6px 0;color:#71717a">Subtotal</td><td style="padding:6px 0;text-align:right">${money(order.subtotal)}</td></tr>
<tr><td style="padding:6px 0;color:#71717a">Delivery</td><td style="padding:6px 0;text-align:right">${order.deliveryFee === 0 ? "Free" : money(order.deliveryFee)}</td></tr>
${order.tax > 0 ? `<tr><td style="padding:6px 0;color:#71717a">Tax</td><td style="padding:6px 0;text-align:right">${money(order.tax)}</td></tr>` : ""}
<tr><td style="padding:8px 0;font-weight:bold;border-top:1px solid #e4e4e7">Total</td><td style="padding:8px 0;text-align:right;font-weight:bold;border-top:1px solid #e4e4e7">${money(order.total)}</td></tr>
<tr><td style="padding:4px 0;color:#71717a">Advance paid</td><td style="padding:4px 0;text-align:right">${money(order.advanceAmount)}</td></tr>
${order.balanceDue > 0 ? `<tr><td style="padding:4px 0;color:#71717a">Balance before dispatch</td><td style="padding:4px 0;text-align:right">${money(order.balanceDue)}</td></tr>` : ""}
</table>`;
}

function itemsText(order: OrderDTO): string {
  return order.items
    .map((i) => [`- ${itemLine(i)}: ${formatPrice(i.lineTotal, order.currency)}`, i.customText ? `  Text: ${i.customText}` : "", i.designFile ? `  Design file: ${i.designFile.name}` : ""].filter(Boolean).join("\n"))
    .join("\n");
}

export function customerOrderEmail(order: OrderDTO) {
  const confirmHref = whatsappLink(DEFAULT_STORE_INFO, orderWhatsAppMessage(order));
  const trackHref = `${siteUrl()}/track-order?order=${encodeURIComponent(order.orderNumber)}`;
  const firstName = order.customerName.split(" ")[0] || order.customerName;
  const html = layout(
    `Thank you, ${firstName}! We received your order.`,
    `<p>Your order <strong>${esc(order.orderNumber)}</strong> has been received. Its status is <strong>Pending payment verification</strong>.</p>
<p>We are verifying your payment receipt. You will receive your <strong>digital mockup on WhatsApp within a few hours</strong>. We only start cutting after you approve it.</p>
${itemsTable(order, false)}
<table style="width:100%;border-collapse:collapse">
${row("Payment plan", esc(planSummary(order)))}
${row("Paid via", esc(PAYMENT_METHOD_LABELS[order.paymentMethod]))}
${row("Delivering to", `${esc(order.customerName)}<br>${esc(order.shippingAddress)}<br>${esc(order.city)}`)}
</table>
<h2 style="font-size:16px;margin:20px 0 8px">What happens next</h2>
<ol style="padding-left:20px;margin:0">
<li>We verify your payment (usually within a few hours).</li>
<li>We send your digital mockup on WhatsApp for approval.</li>
<li>After you approve, we prepare and pack your order.</li>
${order.balanceDue > 0 ? `<li>We send a photo or video of the finished piece; you pay the remaining ${esc(formatPrice(order.balanceDue, order.currency))}.</li>` : ""}
<li>Dispatch with delivery in 3–4 working days across Pakistan.</li>
</ol>
<p style="margin-top:20px"><a href="${esc(confirmHref)}" style="display:inline-block;background:#25d366;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:bold">Confirm on WhatsApp</a></p>
<p style="font-size:13px;color:#52525b">Track your order any time: <a href="${esc(trackHref)}">${esc(trackHref)}</a> (use your order number and phone number).</p>`,
  );
  const text = [
    `Thank you, ${firstName}! We received your order ${order.orderNumber}.`,
    "Status: Pending payment verification.",
    "We are verifying your payment receipt. You will receive your digital mockup on WhatsApp within a few hours.",
    "",
    itemsText(order),
    "",
    `Total: ${formatPrice(order.total, order.currency)}`,
    `Payment plan: ${planSummary(order)}`,
    `Paid via: ${PAYMENT_METHOD_LABELS[order.paymentMethod]}`,
    "",
    `Confirm on WhatsApp: ${confirmHref}`,
    `Track your order: ${trackHref}`,
  ].join("\n");
  return { subject: `Order ${order.orderNumber} received: payment verification in progress`, html, text };
}

export function adminNewOrderEmail(order: OrderDTO) {
  const orderUrl = `${siteUrl()}/admin/orders/${order.id}`;
  const receipt = order.paymentReceipt;
  const html = layout(
    `New order ${order.orderNumber}: verify payment`,
    `<p><a href="${esc(orderUrl)}" style="display:inline-block;background:#d4261c;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:999px;font-weight:bold">Open order in admin</a></p>
<table style="width:100%;border-collapse:collapse">
${row("Placed", esc(formatDateTime(order.createdAt)))}
${row("Payment plan", esc(planSummary(order)))}
${row("Paid via", esc(PAYMENT_METHOD_LABELS[order.paymentMethod]))}
${row("Transaction ID", order.transactionRef ? esc(order.transactionRef) : "<span style=\"color:#a1a1aa\">Not given</span>")}
${row("Payment screenshot", receipt ? `<a href="${esc(fileUrl(receipt.key))}">${esc(receipt.name)}</a>` : "Missing")}
${row("Customer", esc(order.customerName))}
${row("Phone / WhatsApp", `<a href="https://wa.me/${esc(order.phone.replace(/^0/, "92"))}">${esc(order.phone)}</a>`)}
${row("Email", `<a href="mailto:${esc(order.email)}">${esc(order.email)}</a>`)}
${row("Address", `${esc(order.shippingAddress)}${order.landmark ? `<br>Near ${esc(order.landmark)}` : ""}<br>${esc(order.city)}${order.province ? `, ${esc(order.province)}` : ""}`)}
${order.customerNote ? row("Order notes", esc(order.customerNote)) : ""}
</table>
${itemsTable(order, true)}
<p style="font-size:12px;color:#71717a">File links open after you sign in to the admin panel.</p>`,
  );
  const text = [
    `New order ${order.orderNumber}: verify payment`,
    `Admin: ${orderUrl}`,
    `Payment plan: ${planSummary(order)}`,
    `Paid via: ${PAYMENT_METHOD_LABELS[order.paymentMethod]}${order.transactionRef ? ` (ref ${order.transactionRef})` : ""}`,
    receipt ? `Payment screenshot: ${fileUrl(receipt.key)}` : "Payment screenshot: missing",
    `Customer: ${order.customerName}, ${order.phone}, ${order.email}`,
    `Address: ${order.shippingAddress}, ${order.city}`,
    order.customerNote ? `Notes: ${order.customerNote}` : "",
    "",
    itemsText(order),
    ...order.items.filter((i) => i.designFile).map((i) => `Design file (${i.name}): ${fileUrl(i.designFile!.key)}`),
  ]
    .filter((l) => l !== "")
    .join("\n");
  return { subject: `New order ${order.orderNumber} · ${formatPrice(order.advanceAmount, order.currency)} to verify`, html, text };
}

/**
 * Send the customer receipt and the staff alert. Never throws: a mail problem
 * must not undo a placed order. Waits at most ~20 s so checkout stays responsive.
 */
export async function sendOrderPlacedEmails(order: OrderDTO): Promise<void> {
  const jobs: Promise<unknown>[] = [];
  const staff = adminOrderEmail();
  const admin = adminNewOrderEmail(order);
  if (staff) jobs.push(sendMail({ to: staff, replyTo: order.email || undefined, ...admin }));
  if (order.email) {
    const customer = customerOrderEmail(order);
    jobs.push(sendMail({ to: order.email, replyTo: staff || undefined, ...customer }));
  }
  const timeout = new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), 20_000).unref?.());
  const result = await Promise.race([Promise.allSettled(jobs), timeout]);
  if (result === "timeout") {
    console.error(`[orders] order emails for ${order.orderNumber} are taking too long; continuing`);
    return;
  }
  result.forEach((r, i) => {
    if (r.status === "rejected") console.error(`[orders] ${staff && i === 0 ? "staff" : "customer"} email for ${order.orderNumber} failed`, r.reason);
  });
}
