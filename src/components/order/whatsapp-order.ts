import { BUSINESS, whatsappLink } from "@/content/business";
import { formatPrice } from "@/lib/utils";
import { formatPickup } from "@/modules/pickups/pickup.rules";
import type { PickupConfirmationDTO } from "@/modules/pickups/pickup.types";

export interface WhatsappOrder {
  items: { name: string; price: number; qty: number }[];
  total: number;
  /** Null when no pickup time could be offered; staff then agree one in the chat. */
  slot: { date: string; time: number } | null;
  name: string;
  notes: string;
}

/** The whole order written out: every dish with its quantity and price, the total, and who collects it when. */
export function whatsappOrderMessage({ items, total, slot, name, notes }: WhatsappOrder, extra: string[] = []): string {
  return [
    `Hi ${BUSINESS.name}, I'd like to order:`,
    "",
    ...items.map((i) => `${i.qty} x ${i.name}${i.qty > 1 ? ` (${formatPrice(i.price)} each)` : ""}: ${formatPrice(i.price * i.qty)}`),
    "",
    `Items: ${items.reduce((n, i) => n + i.qty, 0)}`,
    `*Total: ${formatPrice(total)}*`,
    "",
    `Collect: ${slot ? formatPickup(slot.date, slot.time) : "as soon as possible"}`,
    `Name: ${name}`,
    ...(notes ? [`Note: ${notes}`] : []),
    ...extra,
  ].join("\n");
}

/** WhatsApp chat with an order that was also saved on the website, ready to send. */
export function whatsappOrderLink(to: { whatsapp: string }, order: PickupConfirmationDTO, notes: string, origin: string): string {
  return whatsappLink(
    to,
    whatsappOrderMessage({ items: order.items, total: order.total, slot: order, name: order.name, notes }, [
      `Order number: ${order.reference}`,
      `Follow it: ${origin}/my-order?order=${order.reference}`,
    ]),
  );
}

/** Opens a chat from a tap. A real link click, so phones don't block it and <WhatsAppTracking> counts it. */
export function openWhatsapp(href: string, placement: string) {
  const a = document.createElement("a");
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.dataset.wa = placement;
  document.body.append(a);
  a.click();
  a.remove();
}
