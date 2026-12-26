import { beforeEach, describe, expect, it, vi } from "vitest";

const sent: { to: string; subject: string; html: string; text: string }[] = [];
vi.mock("@/lib/mailer", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/mailer")>();
  return {
    ...actual,
    sendMail: vi.fn(async (m: { to: string; subject: string; html: string; text: string }) => {
      sent.push(m);
      return "sent" as const;
    }),
  };
});

import { OrderModel } from "@/modules/orders/order.model";
import { getOrderById, placeOrder, updateOrderStatus, updatePaymentStatus } from "@/modules/orders/order.service";
import {
  balanceReminderEmail,
  canRemindBalance,
  deliveredEmail,
  paymentRejectedEmail,
  paymentVerifiedEmail,
  sendBalanceReminderEmail,
  sendOrderStatusEmail,
  sendPaymentStatusEmail,
  shippedEmail,
} from "@/modules/orders/order.status-emails";
import { updateSettings } from "@/modules/settings/settings.service";
import { checkoutInput, makeCategory, makeProduct } from "./helpers";

async function order(plan: "full" | "partial" = "full") {
  await updateSettings({ deliveryFee: 250, freeDeliveryThreshold: null });
  const p = await makeProduct((await makeCategory()).id, { name: "Pizza Deal", price: 2500, stock: 10 });
  const { order: placed } = await placeOrder(
    await checkoutInput([{ productId: p.id, quantity: 1 }], { paymentPlan: plan, customerName: "Ayesha Khan", email: "ayesha@example.com" }),
  );
  const id = String((await OrderModel.findOne({ orderNumber: placed.orderNumber }).lean())!._id);
  return getOrderById(id);
}

beforeEach(() => {
  sent.length = 0;
});

describe("status email templates", () => {
  it("payment verified: full payment, 50% advance and balance received read differently", async () => {
    const full = await order("full");
    const fullMail = paymentVerifiedEmail({ ...full, paymentStatus: "paid" }, "pending_verification");
    expect(fullMail.subject).toContain("Your payment is verified");
    expect(fullMail.text).toContain("Rs 2,750"); // 2,500 + 250 delivery
    expect(fullMail.text).toContain("digital mockup");

    const half = await order("partial");
    const advance = paymentVerifiedEmail({ ...half, paymentStatus: "advance_paid" }, "pending_verification");
    expect(advance.subject).toContain("50% advance is verified");
    expect(advance.text).toContain("Rs 1,500"); // 1,250 + 250 delivery
    expect(advance.text).toContain("remaining Rs 1,250");

    const balance = paymentVerifiedEmail({ ...half, paymentStatus: "paid" }, "advance_paid");
    expect(balance.subject).toContain("fully paid");
    expect(balance.text).toContain("remaining Rs 1,250");
  });

  it("rejected, shipped and delivered emails carry the right links", async () => {
    const o = await order();
    expect(paymentRejectedEmail(o).text).toContain("wa.me/");
    expect(paymentRejectedEmail(o).subject).toContain("Action needed");
    expect(shippedEmail(o).text).toContain(`/track-order?order=${o.orderNumber}`);
    expect(deliveredEmail(o).text).toContain(`/review?order=${o.orderNumber}`);
    // Customer names are escaped in HTML.
    expect(shippedEmail({ ...o, customerName: "<b>X</b>" }).html).not.toContain("<b>X</b>");
  });

  it("balance reminder lists the amounts and payment accounts", async () => {
    const o = await order("partial");
    const mail = balanceReminderEmail(o, [
      { method: "jazzcash", label: "JazzCash", title: "The Shack", number: "0300-1234567", bankName: "", iban: "", qrUrl: "/api/v1/media/abc" },
    ]);
    expect(mail.subject).toContain("balance Rs 1,250 due");
    expect(mail.text).toContain("JazzCash: The Shack, 0300-1234567");
    expect(mail.html).toContain("/api/v1/media/abc");
  });
});

describe("when status emails are sent", () => {
  it("emails on payment verified / rejected only, and only on a real change", async () => {
    const o = await order();
    const verified = await updatePaymentStatus(o.id, { paymentStatus: "paid" });
    expect(await sendPaymentStatusEmail(verified, "pending_verification")).toBe("sent");
    expect(await sendPaymentStatusEmail(verified, "paid")).toBe("skipped");
    expect(await sendPaymentStatusEmail({ ...verified, paymentStatus: "refunded" }, "paid")).toBe("skipped");
    expect(await sendPaymentStatusEmail({ ...verified, paymentStatus: "rejected" }, "pending_verification")).toBe("sent");
    expect(sent.map((m) => m.to)).toEqual(["ayesha@example.com", "ayesha@example.com"]);
    expect(sent[1].subject).toContain("Action needed");
  });

  it("emails on shipped and delivered, not on confirmed", async () => {
    const o = await order();
    const confirmed = await updateOrderStatus(o.id, { orderStatus: "confirmed" });
    expect(await sendOrderStatusEmail(confirmed, "pending")).toBe("skipped");
    const shipped = await updateOrderStatus(o.id, { orderStatus: "shipped" });
    expect(await sendOrderStatusEmail(shipped, "confirmed")).toBe("sent");
    const delivered = await updateOrderStatus(o.id, { orderStatus: "delivered" });
    expect(await sendOrderStatusEmail(delivered, "shipped")).toBe("sent");
    expect(sent.map((m) => m.subject.split(" ")[0])).toEqual(["Your", "Delivered:"]);
  });

  it("never emails an order without an email address", async () => {
    const o = await order();
    expect(await sendOrderStatusEmail({ ...o, email: "", orderStatus: "shipped" }, "confirmed")).toBe("skipped");
    expect(sent).toHaveLength(0);
  });

  it("balance reminders only for 50% orders with a verified advance", async () => {
    const full = await order("full");
    expect(canRemindBalance({ ...full, paymentStatus: "advance_paid" })).toBe(false);
    const half = await order("partial");
    expect(canRemindBalance(half)).toBe(false); // advance not verified yet
    const advance = await updatePaymentStatus(half.id, { paymentStatus: "advance_paid" });
    expect(canRemindBalance(advance)).toBe(true);
    expect(await sendBalanceReminderEmail(advance)).toBe("sent");
    expect(sent[0].subject).toContain("balance Rs 1,250 due");
  });
});
