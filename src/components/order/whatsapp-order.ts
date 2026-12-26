import { BUSINESS, whatsappLink } from "@/content/business";
import { formatPrice } from "@/lib/utils";
import { formatPickup } from "@/modules/pickups/pickup.rules";
import type { PickupConfirmationDTO } from "@/modules/pickups/pickup.types";

/** WhatsApp chat with a placed order written out in full, ready to send. */
export function whatsappOrderLink(order: PickupConfirmationDTO, notes: string, origin: string): string {
  return whatsappLink(
    [
      `Hi ${BUSINESS.name}, I'd like to order:`,
      ...order.items.map((i) => `${i.qty} x ${i.name}, ${formatPrice(i.price * i.qty)}`),
      `Total: ${formatPrice(order.total)}`,
      "",
      `Collect: ${formatPickup(order.date, order.time)}`,
      `Name: ${order.name}`,
      ...(notes ? [`Note: ${notes}`] : []),
      `Order number: ${order.reference}`,
      `Follow it: ${origin}/my-order?order=${order.reference}`,
    ].join("\n"),
  );
}
