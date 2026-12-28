import { siteUrl } from "@/lib/env";
import { escapeHtml as esc, sendMail } from "@/lib/mailer";
import { formatPrice } from "@/lib/utils";
import { BUSINESS, whatsappLink } from "@/content/business";
import { DEFAULT_STORE_INFO } from "@/content/store-info"; // TODO: read Admin → Settings before ONLINE_CHECKOUT is switched on again
import { getSettings } from "@/modules/settings/settings.service";
import { paymentAccounts, type PaymentAccount } from "@/modules/settings/settings.types";
import { adminOrderEmail, itemsTable, layout, row } from "./order.notifications";
import { PAYMENT_METHOD_LABELS, type OrderDTO, type OrderStatus, type PaymentStatus } from "./order.types";

/**
 * Customer emails sent when the admin moves an order forward:
 *  - payment verified (advance or full), balance received
 *  - payment could not be verified
 *  - shipped
 *  - delivered (with a review link)
 *  - balance reminder for 50% orders (sent by the admin with a button)
 */

type Email = { subject: string; html: string; text: string };

const money = (order: OrderDTO, n: number) => formatPrice(n, order.currency);
const firstName = (order: OrderDTO) => order.customerName.split(/\s+/)[0] || order.customerName;
const trackUrl = (order: OrderDTO) => `${siteUrl()}/track-order?order=${encodeURIComponent(order.orderNumber)}`;
const reviewUrl = (order: OrderDTO) => `${siteUrl()}/review?order=${encodeURIComponent(order.orderNumber)}`;

function button(href: string, label: string, color: "gold" | "whatsapp" = "gold"): string {
  const style =
    color === "whatsapp"
      ? "background:#25d366;color:#ffffff"
      : "background:#0b0b0c;color:#e8c77a";
  return `<p style="margin:20px 0"><a href="${esc(href)}" style="display:inline-block;${style};text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold">${esc(label)}</a></p>`;
}

function trackLine(order: OrderDTO): string {
  return `<p style="font-size:13px;color:#52525b">Track your order any time: <a href="${esc(trackUrl(order))}">${esc(trackUrl(order))}</a></p>`;
}

function whatsappHelp(order: OrderDTO, message: string): string {
  return whatsappLink(DEFAULT_STORE_INFO, `Hi ${BUSINESS.name}, ${message} (order ${order.orderNumber})`);
}

// ─── Payment ────────────────────────────────────────────────────────────────

/** Payment verified: full payment, 50% advance, or the 50% balance arriving. */
export function paymentVerifiedEmail(order: OrderDTO, previous: PaymentStatus): Email {
  const name = firstName(order);
  const balanceNowPaid = order.paymentStatus === "paid" && previous === "advance_paid";
  const advanceOnly = order.paymentStatus === "advance_paid";

  const headline = balanceNowPaid ? "Balance received: your order is fully paid" : advanceOnly ? "Your 50% advance is verified" : "Your payment is verified";
  const intro = balanceNowPaid
    ? `Thank you, ${name}! We received the remaining ${money(order, order.balanceDue)} for order ${order.orderNumber}. Your order is now fully paid and we are getting it ready for dispatch.`
    : advanceOnly
      ? `Thank you, ${name}! We verified your advance of ${money(order, order.advanceAmount)} for order ${order.orderNumber}.`
      : `Thank you, ${name}! We verified your payment of ${money(order, order.total)} for order ${order.orderNumber}.`;

  const next = balanceNowPaid
    ? ["We pack your order with breakage-safe packaging.", "We dispatch it and email you when it's on the way.", "Delivery in 3–4 working days across Pakistan."]
    : [
        "We send your digital mockup on WhatsApp within a few hours.",
        "You approve it (or ask for changes). Nothing is cut before you approve.",
        "We prepare and pack your order.",
        ...(advanceOnly ? [`We send a photo / video of your finished piece, and you pay the remaining ${money(order, order.balanceDue)}.`] : []),
        "We dispatch it and email you when it's on the way.",
      ];

  const html = layout(
    headline,
    `<p>${esc(intro)}</p>
${balanceNowPaid ? "" : itemsTable(order, false)}
<h2 style="font-size:16px;margin:20px 0 8px">What happens next</h2>
<ol style="padding-left:20px;margin:0">${next.map((l) => `<li>${esc(l)}</li>`).join("")}</ol>
${trackLine(order)}`,
  );
  const text = [intro, "", "What happens next:", ...next.map((l, i) => `${i + 1}. ${l}`), "", `Track your order: ${trackUrl(order)}`].join("\n");
  return { subject: `${headline} · ${order.orderNumber}`, html, text };
}

export function paymentRejectedEmail(order: OrderDTO): Email {
  const name = firstName(order);
  const help = whatsappHelp(order, "I need help with my payment");
  const intro = `Hi ${name}, we could not verify the payment screenshot for order ${order.orderNumber}.`;
  const reasons = [
    "The amount does not match the amount due.",
    "The payment has not reached our account yet.",
    "The screenshot is unclear or does not show the transaction ID.",
  ];
  const html = layout(
    "We couldn't verify your payment",
    `<p>${esc(intro)}</p>
<p>This usually happens when:</p>
<ul style="padding-left:20px;margin:0">${reasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
<p>Your order is on hold, not cancelled. Message us on WhatsApp with your order number and a clear screenshot (or transaction ID), and we will sort it out quickly.</p>
<table style="width:100%;border-collapse:collapse">
${row("Order", esc(order.orderNumber))}
${row("Amount due now", esc(money(order, order.advanceAmount)))}
${row("Paid via", esc(PAYMENT_METHOD_LABELS[order.paymentMethod]))}
</table>
${button(help, "Message us on WhatsApp", "whatsapp")}`,
  );
  const text = [
    intro,
    "",
    "This usually happens when:",
    ...reasons.map((r) => `- ${r}`),
    "",
    "Your order is on hold, not cancelled. Message us on WhatsApp with your order number and a clear screenshot.",
    `WhatsApp: ${help}`,
  ].join("\n");
  return { subject: `Action needed: payment for order ${order.orderNumber}`, html, text };
}

// ─── Delivery ───────────────────────────────────────────────────────────────

export function shippedEmail(order: OrderDTO): Email {
  const name = firstName(order);
  const intro = `Good news, ${name}! Order ${order.orderNumber} is packed and on its way to you.`;
  const html = layout(
    "Your order is on its way 🚚",
    `<p>${esc(intro)}</p>
<table style="width:100%;border-collapse:collapse">
${row("Delivering to", `${esc(order.customerName)}<br>${esc(order.shippingAddress)}<br>${esc(order.city)}`)}
${row("Expected", "3–4 working days")}
</table>
<p>Please keep your phone on: the courier may call before delivery. If anything arrives damaged, send us photos or a short video on WhatsApp within 48 hours and we will replace it.</p>
${button(trackUrl(order), "Track your order")}`,
  );
  const text = [intro, `Delivering to: ${order.shippingAddress}, ${order.city}`, "Expected: 3–4 working days", "", `Track your order: ${trackUrl(order)}`].join("\n");
  return { subject: `Your order ${order.orderNumber} is on its way`, html, text };
}

export function deliveredEmail(order: OrderDTO): Email {
  const name = firstName(order);
  const intro = `Hi ${name}, order ${order.orderNumber} has been delivered. We hope you love it!`;
  const html = layout(
    "Delivered! How did we do?",
    `<p>${esc(intro)}</p>
<p>Could you take a minute to rate your order? Your review helps other customers and means a lot to our small team.</p>
${button(reviewUrl(order), "⭐ Rate your order")}
<p style="font-size:13px;color:#52525b">Something not right? Send photos or a short video on WhatsApp within 48 hours of delivery and we will make it right.</p>`,
  );
  const text = [intro, "", "Could you take a minute to rate your order?", reviewUrl(order)].join("\n");
  return { subject: `Delivered: how was your order ${order.orderNumber}?`, html, text };
}

// ─── 50% balance ────────────────────────────────────────────────────────────

function accountBlock(a: PaymentAccount): string {
  const lines = [
    a.bankName ? row("Bank", esc(a.bankName)) : "",
    row("Account title", esc(a.title)),
    a.iban ? row("IBAN", `<span style="font-family:monospace">${esc(a.iban)}</span>`) : "",
    a.number ? row(a.method === "bank_transfer" ? "Account number" : "Number", `<span style="font-family:monospace">${esc(a.number)}</span>`) : "",
  ].join("");
  const qr = a.qrUrl
    ? `<p style="margin:8px 0 0"><img src="${esc(a.qrUrl.startsWith("/") ? `${siteUrl()}${a.qrUrl}` : a.qrUrl)}" alt="${esc(a.label)} QR code" width="160" height="160" style="display:block;border:1px solid #e4e4e7;border-radius:8px"></p>`
    : "";
  return `<div style="border:1px solid #e4e4e7;border-radius:10px;padding:12px 14px;margin:10px 0">
<p style="margin:0 0 6px;font-weight:bold">${esc(a.label)}</p>
<table style="width:100%;border-collapse:collapse">${lines}</table>${qr}</div>`;
}

export function balanceReminderEmail(order: OrderDTO, accounts: PaymentAccount[]): Email {
  const name = firstName(order);
  const send = whatsappHelp(order, `I have paid the remaining ${money(order, order.balanceDue)}. Here is my screenshot`);
  const intro = `Hi ${name}, your order ${order.orderNumber} is ready! Please pay the remaining ${money(order, order.balanceDue)} so we can dispatch it.`;
  const html = layout(
    "Your order is ready: please pay the balance",
    `<p>${esc(intro)}</p>
<table style="width:100%;border-collapse:collapse">
${row("Order total", esc(money(order, order.total)))}
${row("Advance paid", esc(money(order, order.advanceAmount)))}
${row("Balance to pay now", `<strong>${esc(money(order, order.balanceDue))}</strong>`)}
</table>
<h2 style="font-size:16px;margin:20px 0 8px">Pay to any of these accounts</h2>
${accounts.length ? accounts.map(accountBlock).join("") : "<p>Message us on WhatsApp and we will share our account details.</p>"}
<p>After paying, send the screenshot on WhatsApp. We dispatch as soon as it is verified.</p>
${button(send, "Send payment screenshot on WhatsApp", "whatsapp")}`,
  );
  const text = [
    intro,
    "",
    `Order total: ${money(order, order.total)}`,
    `Advance paid: ${money(order, order.advanceAmount)}`,
    `Balance to pay now: ${money(order, order.balanceDue)}`,
    "",
    "Pay to:",
    ...accounts.map((a) => `- ${a.label}: ${a.title}${a.iban ? `, IBAN ${a.iban}` : ""}${a.number ? `, ${a.number}` : ""}`),
    "",
    `Then send the screenshot on WhatsApp: ${send}`,
  ].join("\n");
  return { subject: `Order ${order.orderNumber} is ready: balance ${money(order, order.balanceDue)} due`, html, text };
}

// ─── Sending ────────────────────────────────────────────────────────────────

/** Send to the customer. Never throws and waits at most ~15 s, so an admin action never fails because of email. */
async function sendToCustomer(order: OrderDTO, email: Email | null, what: string): Promise<"sent" | "skipped" | "failed"> {
  if (!email || !order.email) return "skipped";
  const timeout = new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), 15_000).unref?.());
  try {
    const result = await Promise.race([sendMail({ to: order.email, replyTo: adminOrderEmail() || undefined, ...email }), timeout]);
    if (result === "timeout") {
      console.error(`[orders] ${what} email for ${order.orderNumber} is taking too long; continuing`);
      return "failed";
    }
    return result;
  } catch (error) {
    console.error(`[orders] ${what} email for ${order.orderNumber} failed`, error);
    return "failed";
  }
}

/** Email the customer after the admin changes the payment status (only real changes trigger an email). */
export function sendPaymentStatusEmail(order: OrderDTO, previous: PaymentStatus) {
  if (order.paymentStatus === previous) return Promise.resolve("skipped" as const);
  if (order.paymentStatus === "paid" || order.paymentStatus === "advance_paid") {
    return sendToCustomer(order, paymentVerifiedEmail(order, previous), "payment verified");
  }
  if (order.paymentStatus === "rejected") return sendToCustomer(order, paymentRejectedEmail(order), "payment rejected");
  return Promise.resolve("skipped" as const);
}

/** Email the customer when the order is shipped or delivered. */
export function sendOrderStatusEmail(order: OrderDTO, previous: OrderStatus) {
  if (order.orderStatus === previous) return Promise.resolve("skipped" as const);
  if (order.orderStatus === "shipped") return sendToCustomer(order, shippedEmail(order), "shipped");
  if (order.orderStatus === "delivered") return sendToCustomer(order, deliveredEmail(order), "delivered");
  return Promise.resolve("skipped" as const);
}

/** Can the admin send a balance reminder for this order? */
export function canRemindBalance(order: Pick<OrderDTO, "paymentPlan" | "balanceDue" | "paymentStatus" | "orderStatus" | "email">): boolean {
  return (
    order.paymentPlan === "partial" &&
    order.balanceDue > 0 &&
    order.paymentStatus === "advance_paid" &&
    !["cancelled", "returned", "delivered"].includes(order.orderStatus) &&
    Boolean(order.email)
  );
}

export async function sendBalanceReminderEmail(order: OrderDTO) {
  const accounts = paymentAccounts(await getSettings());
  return sendToCustomer(order, balanceReminderEmail(order, accounts), "balance reminder");
}
