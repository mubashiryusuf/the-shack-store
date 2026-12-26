import { formatPrice } from "@/lib/utils";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_PLAN_LABELS,
  type OrderConfirmationDTO,
  type OrderItem,
} from "./order.types";

/** Pure text builders shared by the order-success page and order emails (safe on server and client). */

export function itemLine(item: Pick<OrderItem, "name" | "variantName" | "quantity">): string {
  return `${item.quantity} × ${item.name}${item.variantName ? ` (${item.variantName})` : ""}`;
}

export function planSummary(
  order: Pick<OrderConfirmationDTO, "paymentPlan" | "advanceAmount" | "balanceDue" | "deliveryFee" | "currency">,
): string {
  const paid = formatPrice(order.advanceAmount, order.currency);
  return order.paymentPlan === "partial"
    ? `${PAYMENT_PLAN_LABELS.partial}: ${paid} paid, ${formatPrice(order.balanceDue, order.currency)} due before dispatch`
    : `${PAYMENT_PLAN_LABELS.full}: ${paid} paid`;
}

/** The WhatsApp message a customer sends to confirm a placed order. */
export function orderWhatsAppMessage(order: OrderConfirmationDTO): string {
  const lines: string[] = [
    "Hi The Shack, I have placed an order on your website.",
    "",
    `*Order ID:* ${order.orderNumber}`,
    `*Name:* ${order.customerName}`,
    "",
    "*Items:*",
  ];
  for (const item of order.items) {
    lines.push(`• ${itemLine(item)}`);
    if (item.customText) lines.push(`   Text: ${item.customText}`);
    if (item.designFile) lines.push(`   Design file: ${item.designFile.name}`);
  }
  lines.push(
    "",
    `*Total:* ${formatPrice(order.total, order.currency)}`,
    `*Payment plan:* ${planSummary(order)}`,
    `*Paid via:* ${PAYMENT_METHOD_LABELS[order.paymentMethod]}`,
    "",
    "I have uploaded my payment receipt. Please verify it and share my digital mockup.",
  );
  return lines.join("\n");
}
