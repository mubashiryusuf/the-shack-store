import { describe, expect, it } from "vitest";
import { AppError, isAppError } from "@/lib/errors";
import { OrderFileModel } from "@/modules/order-files/order-file.model";
import { getOrderFile, storeOrderFile } from "@/modules/order-files/order-file.service";
import { OrderModel } from "@/modules/orders/order.model";
import { getOrderById, placeOrder, priceCart, updatePaymentStatus } from "@/modules/orders/order.service";
import { orderWhatsAppMessage } from "@/modules/orders/order.messages";
import { adminNewOrderEmail, customerOrderEmail } from "@/modules/orders/order.notifications";
import { getProductById } from "@/modules/products/product.service";
import { updateSettings } from "@/modules/settings/settings.service";
import { checkoutAccounts, paymentAccounts, DEFAULT_SETTINGS } from "@/modules/settings/settings.types";
import { checkoutInput, makeCategory, makeOrderFile, makeProduct } from "./helpers";

async function catchError(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    if (isAppError(error)) return error;
    throw error;
  }
  throw new Error("Expected the call to fail");
}

async function idOf(orderNumber: string): Promise<string> {
  const doc = await OrderModel.findOne({ orderNumber }).lean();
  return String(doc!._id);
}

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const PDF = new TextEncoder().encode("%PDF-1.7\n%âãÏÓ\n1 0 obj\n");
const DXF = new TextEncoder().encode("  0\nSECTION\n  2\nHEADER\n  0\nENDSEC\n  0\nEOF\n");

describe("advance-payment orders", () => {
  it("50% plan: charges delivery, records the advance and the balance", async () => {
    await updateSettings({ deliveryFee: 250, freeDeliveryThreshold: null });
    const cat = await makeCategory();
    const p = await makeProduct(cat.id, { price: 2250, stock: 5 });
    const { order } = await placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }], { paymentPlan: "partial", transactionRef: "TX-778899" }));
    expect(order).toMatchObject({ subtotal: 2250, deliveryFee: 250, total: 2500, advanceAmount: 1375, balanceDue: 1125, paymentPlan: "partial" });
    const full = await getOrderById(await idOf(order.orderNumber));
    expect(full.transactionRef).toBe("TX-778899");
    expect(full.paymentStatus).toBe("pending_verification");
  });

  it("stores custom text and design files per line and keeps the uploads", async () => {
    const cat = await makeCategory();
    const p = await makeProduct(cat.id, { price: 500, stock: 10 });
    const design = await makeOrderFile("design", "logo.cdr");
    const input = await checkoutInput([
      { productId: p.id, quantity: 1, customText: "Ayesha & Ali", designFileKey: design.key },
      { productId: p.id, quantity: 2, customText: "Sara" },
    ]);
    const { order } = await placeOrder(input);
    expect(order.items.map((i) => [i.customText, i.quantity, i.designFile?.name ?? null])).toEqual([
      ["Ayesha & Ali", 1, "logo.cdr"],
      ["Sara", 2, null],
    ]);
    // Stock is reserved once for both lines of the same product.
    expect((await getProductById(p.id)).stock).toBe(7);
    // Uploads are claimed: linked to the order and no longer set to expire.
    const files = await OrderFileModel.find({ key: { $in: [design.key, input.receiptKey] } }).lean();
    expect(files).toHaveLength(2);
    for (const f of files) {
      expect(f.expiresAt).toBeNull();
      expect(String(f.orderId)).toBe(await idOf(order.orderNumber));
    }
  });

  it("checks stock across lines of the same product with different names", async () => {
    const cat = await makeCategory();
    const p = await makeProduct(cat.id, { price: 500, stock: 2 });
    const cart = await priceCart({
      items: [
        { productId: p.id, quantity: 1, customText: "A" },
        { productId: p.id, quantity: 2, customText: "B" },
      ],
    });
    expect(cart.lines.map((l) => l.issue)).toEqual(["insufficient_stock", "insufficient_stock"]);
    const err = await catchError(
      placeOrder(
        await checkoutInput([
          { productId: p.id, quantity: 1, customText: "A" },
          { productId: p.id, quantity: 2, customText: "B" },
        ]),
      ),
    );
    expect(err.code).toBe("OUT_OF_STOCK");
    expect((await getProductById(p.id)).stock).toBe(2);
  });

  it("treats custom text as optional", async () => {
    const cat = await makeCategory();
    const p = await makeProduct(cat.id, { price: 500 });
    const cart = await priceCart({ items: [{ productId: p.id, quantity: 1 }] });
    expect(cart.lines[0].issue).toBeNull();
    expect(cart.hasIssues).toBe(false);
    const blank = await placeOrder(await checkoutInput([{ productId: p.id, quantity: 1, customText: "   " }]));
    expect(blank.order.items[0].customText).toBe("");
    const { order } = await placeOrder(await checkoutInput([{ productId: p.id, quantity: 1, customText: "Hamza" }]));
    expect(order.items[0].customText).toBe("Hamza");
  });

  it("rejects a missing, reused or wrong-kind receipt", async () => {
    const cat = await makeCategory();
    const p = await makeProduct(cat.id, { stock: 10 });
    const first = await checkoutInput([{ productId: p.id, quantity: 1 }]);
    await placeOrder(first);
    // The same receipt can't be used for a second order.
    const reused = await catchError(placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }], { receiptKey: first.receiptKey })));
    expect(reused.code).toBe("VALIDATION_ERROR");
    expect((reused.details as { fieldErrors: Record<string, string[]> }).fieldErrors.receiptKey).toBeDefined();
    // A design upload is not a payment receipt.
    const design = await makeOrderFile("design");
    expect((await catchError(placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }], { receiptKey: design.key })))).code).toBe(
      "VALIDATION_ERROR",
    );
    // Nothing was reserved by the failed attempts.
    expect((await getProductById(p.id)).stock).toBe(9);
  });

  it("refuses a payment method without account details", async () => {
    const cat = await makeCategory();
    const p = await makeProduct(cat.id);
    const err = await catchError(placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }], { paymentMethod: "bank_transfer" })));
    expect(err.code).toBe("VALIDATION_ERROR");
    expect((err.details as { fieldErrors: Record<string, string[]> }).fieldErrors.paymentMethod).toBeDefined();
  });

  it("verifies payments: the 50% plan goes to advance received, then paid", async () => {
    const cat = await makeCategory();
    const p = await makeProduct(cat.id);
    const full = await placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }]));
    const fullId = await idOf(full.order.orderNumber);
    expect((await catchError(updatePaymentStatus(fullId, { paymentStatus: "advance_paid" }))).code).toBe("INVALID_TRANSITION");
    expect((await updatePaymentStatus(fullId, { paymentStatus: "paid" })).paymentStatus).toBe("paid");

    const partial = await placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }], { paymentPlan: "partial" }));
    const partialId = await idOf(partial.order.orderNumber);
    expect((await updatePaymentStatus(partialId, { paymentStatus: "rejected" })).paymentStatus).toBe("rejected");
    expect((await updatePaymentStatus(partialId, { paymentStatus: "advance_paid" })).paymentStatus).toBe("advance_paid");
    expect((await updatePaymentStatus(partialId, { paymentStatus: "paid" })).paymentStatus).toBe("paid");
  });

  it("builds the WhatsApp confirmation and emails with the order details", async () => {
    const cat = await makeCategory();
    const p = await makeProduct(cat.id, { name: "Neon Sign", price: 9000 });
    const design = await makeOrderFile("design", "logo.png");
    const { order } = await placeOrder(
      await checkoutInput([{ productId: p.id, quantity: 1, customText: "Cafe <Noor> & Co", designFileKey: design.key }], { paymentPlan: "partial" }),
    );
    const message = orderWhatsAppMessage(order);
    expect(message).toContain(order.orderNumber);
    expect(message).toContain("Test Customer");
    expect(message).toContain("Text: Cafe Noor & Co"); // angle brackets are stripped on input
    expect(message).toContain("50% advance");

    const record = await getOrderById(await idOf(order.orderNumber));
    const admin = adminNewOrderEmail(record);
    expect(admin.html).toContain(`/admin/files/${record.paymentReceipt!.key}`);
    expect(admin.html).toContain(`/admin/files/${design.key}`);
    expect(admin.html).toContain("Cafe Noor &amp; Co"); // customer text is HTML-escaped
    expect(admin.html).not.toContain("<Noor>");
    const customer = customerOrderEmail(record);
    expect(customer.subject).toContain(order.orderNumber);
    expect(customer.html).not.toContain("/admin/files/"); // customers never get file links
  });
});

describe("order file uploads", () => {
  it("accepts real files and rejects renamed or oversized ones", async () => {
    const png = await storeOrderFile(new File([PNG], "screenshot.PNG"), "receipt");
    expect(png).toMatchObject({ name: "screenshot.PNG", contentType: "image/png" });
    expect(png.key).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect((await storeOrderFile(new File([PDF], "receipt.pdf"), "receipt")).contentType).toBe("application/pdf");
    expect((await storeOrderFile(new File([DXF], "cut.dxf"), "design")).name).toBe("cut.dxf");

    const code = async (p: Promise<unknown>) => (await catchError(p)).code;
    expect(await code(storeOrderFile(new File([PDF], "fake.png"), "receipt"))).toBe("BAD_REQUEST"); // content doesn't match
    expect(await code(storeOrderFile(new File([DXF], "cut.dxf"), "receipt"))).toBe("BAD_REQUEST"); // receipts can't be DXF
    expect(await code(storeOrderFile(new File([PNG], "script.html"), "design"))).toBe("BAD_REQUEST");
    expect(await code(storeOrderFile(new File([new Uint8Array(10 * 1024 * 1024 + 1)], "big.png"), "design"))).toBe("BAD_REQUEST");
    expect(await code(storeOrderFile(null, "design"))).toBe("BAD_REQUEST");
  });

  it("strips path parts from file names and serves the stored bytes", async () => {
    const ref = await storeOrderFile(new File([PNG], "..\\..\\evil<b>.png"), "design");
    expect(ref.name).toBe("evilb.png");
    const file = await getOrderFile(ref.key);
    expect(file?.data.length).toBe(PNG.length);
    expect(await getOrderFile("not-a-key")).toBeNull();
  });
});

describe("payment accounts", () => {
  it("only lists enabled accounts with their details filled in", () => {
    expect(paymentAccounts(DEFAULT_SETTINGS)).toEqual([]);
    const accounts = paymentAccounts({
      ...DEFAULT_SETTINGS,
      bankName: "Meezan Bank",
      bankAccountTitle: "The Shack",
      bankIban: "PK36MEZN0000001234567890",
      easypaisaTitle: "The Shack",
      easypaisaNumber: "0300-1234567",
      jazzcashEnabled: false,
      jazzcashTitle: "The Shack",
      jazzcashNumber: "0300-7654321",
    });
    expect(accounts.map((a) => a.method)).toEqual(["bank_transfer", "easypaisa"]);
  });

  it("checkout only offers accounts with a QR code to scan", () => {
    const base = { ...DEFAULT_SETTINGS, easypaisaTitle: "The Shack", easypaisaNumber: "0300-1234567", jazzcashTitle: "The Shack", jazzcashNumber: "0300-7654321" };
    expect(checkoutAccounts(base)).toEqual([]);
    expect(checkoutAccounts({ ...base, jazzcashQrUrl: "/api/v1/media/qr" }).map((a) => a.method)).toEqual(["jazzcash"]);
  });

  it("validates the IBAN format", async () => {
    expect((await updateSettings({ bankIban: "pk36 mezn 0000 0012 3456 7890" })).bankIban).toBe("PK36MEZN0000001234567890");
    expect((await catchError(updateSettings({ bankIban: "12345" }))).code).toBe("VALIDATION_ERROR");
  });
});
