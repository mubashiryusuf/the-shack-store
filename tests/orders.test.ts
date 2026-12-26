import { describe, expect, it } from "vitest";
import { AppError, isAppError } from "@/lib/errors";
import { OrderModel } from "@/modules/orders/order.model";
import {
  cancelOrder,
  getOrderById,
  listAdminOrders,
  placeOrder,
  priceCart,
  updateOrderStatus,
} from "@/modules/orders/order.service";
import { getProductById, setProductStatus } from "@/modules/products/product.service";
import { updateSettings } from "@/modules/settings/settings.service";
import { checkoutInput, makeCategory, makeProduct } from "./helpers";

async function catchError(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    if (isAppError(error)) return error;
    throw error;
  }
  throw new Error("Expected the call to fail");
}

async function orderIdFor(orderNumber: string): Promise<string> {
  const doc = await OrderModel.findOne({ orderNumber }).lean();
  if (!doc) throw new Error("order not found");
  return String(doc._id);
}

describe("priceCart", () => {
  it("uses database prices, ignores client prices and applies settings charges", async () => {
    await updateSettings({ deliveryFee: 300, freeDeliveryThreshold: 10_000 });
    const category = await makeCategory();
    const p = await makeProduct(category.id, { price: 2000, salePrice: 1500 });
    const cart = await priceCart({ items: [{ productId: p.id, quantity: 2, unitPrice: 1, price: 1 }] });
    expect(cart.lines[0]).toMatchObject({ unitPrice: 1500, lineTotal: 3000, issue: null, slug: p.slug });
    expect(cart).toMatchObject({ subtotal: 3000, deliveryFee: 300, total: 3300, hasIssues: false, freeDeliveryThreshold: 10_000 });
    expect(cart.plans.partial).toEqual({ deliveryFee: 300, tax: 0, total: 3300, payNow: 1800, balanceDue: 1500 });
  });

  it("flags unavailable and insufficient-stock lines and excludes them from totals", async () => {
    const category = await makeCategory();
    const ok = await makeProduct(category.id, { price: 1000, stock: 5 });
    const low = await makeProduct(category.id, { price: 700, stock: 1 });
    const hidden = await makeProduct(category.id, { isActive: false });
    const variantProduct = await makeProduct(category.id, { variants: [{ name: "50 ml", sku: "PC-50", price: 3000, stock: 2 }] });
    const cart = await priceCart({
      items: [
        { productId: ok.id, quantity: 2 },
        { productId: low.id, quantity: 3 },
        { productId: hidden.id, quantity: 1 },
        { productId: "f".repeat(24), quantity: 1 },
        { productId: variantProduct.id, quantity: 1 }, // variant product without a variant
        { productId: ok.id, variantSku: "NOPE", quantity: 1 }, // simple product with a variant SKU
      ],
    });
    expect(cart.lines.map((l) => l.issue)).toEqual([null, "insufficient_stock", "unavailable", "unavailable", "unavailable", "unavailable"]);
    expect(cart.lines[1].availableStock).toBe(1);
    expect(cart.subtotal).toBe(2000);
    expect(cart.hasIssues).toBe(true);
  });
});

describe("placeOrder", () => {
  it("creates an order with snapshots, charges and decremented stock", async () => {
    await updateSettings({ deliveryFee: 250, freeDeliveryThreshold: null });
    const category = await makeCategory();
    const simple = await makeProduct(category.id, {
      name: "Amber Mist",
      price: 4000,
      salePrice: 3500,
      stock: 5,
      images: [{ url: "https://cdn.example.com/amber.jpg", alt: "" }],
    });
    const variant = await makeProduct(category.id, {
      variants: [
        { name: "50 ml", sku: "VX-50", price: 6000, stock: 3 },
        { name: "100 ml", sku: "VX-100", price: 9000, stock: 4 },
      ],
    });

    const { order, duplicate } = await placeOrder(
      await checkoutInput([
        { productId: simple.id, quantity: 2 },
        { productId: variant.id, variantSku: "vx-100", quantity: 1 },
      ]),
    );
    expect(duplicate).toBe(false);
    expect(order.orderNumber).toMatch(/^TS-\d{6}-[0-9A-Z]{5}$/);
    expect(order.items[0]).toMatchObject({ name: "Amber Mist", sku: simple.sku, unitPrice: 3500, quantity: 2, lineTotal: 7000, image: "https://cdn.example.com/amber.jpg" });
    expect(order.items[1]).toMatchObject({ sku: "VX-100", variantName: "100 ml", unitPrice: 9000, lineTotal: 9000 });
    expect(order).toMatchObject({
      subtotal: 16_000,
      deliveryFee: 250, // delivery is charged on 100% advance too
      total: 16_250,
      paymentMethod: "jazzcash",
      paymentPlan: "full",
      advanceAmount: 16_250,
      balanceDue: 0,
      paymentStatus: "pending_verification",
      phone: "03001234567",
    });
    // Customer-facing DTO never includes internal fields.
    expect(order).not.toHaveProperty("adminNote");
    expect(order).not.toHaveProperty("statusHistory");
    expect(order).not.toHaveProperty("id");

    expect((await getProductById(simple.id)).stock).toBe(3);
    const v = await getProductById(variant.id);
    expect(v.variants.find((x) => x.sku === "VX-100")?.stock).toBe(3);
    expect(v.variants.find((x) => x.sku === "VX-50")?.stock).toBe(3);
    expect(v.stock).toBe(6);

    const full = await getOrderById(await orderIdFor(order.orderNumber));
    expect(full.orderStatus).toBe("pending");
    expect(full.paymentStatus).toBe("pending_verification");
    expect(full.paymentReceipt?.name).toBe("receipt.png");
    expect(full.statusHistory.map((h) => h.status)).toEqual(["pending"]);
  });

  it("keeps the price snapshot when the product price changes later", async () => {
    const category = await makeCategory();
    const p = await makeProduct(category.id, { price: 1000 });
    const { order } = await placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }]));
    await (await import("@/modules/products/product.service")).updateProduct(p.id, { price: 5000 });
    const full = await getOrderById(await orderIdFor(order.orderNumber));
    expect(full.items[0].unitPrice).toBe(1000);
  });

  it("returns the existing order for a repeated idempotency key without decrementing twice", async () => {
    const category = await makeCategory();
    const p = await makeProduct(category.id, { stock: 5 });
    const input = await checkoutInput([{ productId: p.id, quantity: 2 }]);
    const first = await placeOrder(input);
    const second = await placeOrder(input);
    expect(second.duplicate).toBe(true);
    expect(second.order.orderNumber).toBe(first.order.orderNumber);
    expect(await OrderModel.countDocuments()).toBe(1);
    expect((await getProductById(p.id)).stock).toBe(3);
  });

  it("handles concurrent requests with the same idempotency key", async () => {
    const category = await makeCategory();
    const p = await makeProduct(category.id, { stock: 5 });
    const input = await checkoutInput([{ productId: p.id, quantity: 1 }]);
    const results = await Promise.all([placeOrder(input), placeOrder(input), placeOrder(input)]);
    expect(new Set(results.map((r) => r.order.orderNumber)).size).toBe(1);
    expect(await OrderModel.countDocuments()).toBe(1);
    expect((await getProductById(p.id)).stock).toBe(4);
  });

  it("rejects insufficient stock with OUT_OF_STOCK details and leaves stock unchanged", async () => {
    const category = await makeCategory();
    const a = await makeProduct(category.id, { stock: 5 });
    const b = await makeProduct(category.id, { stock: 1 });
    const error = await catchError(
      placeOrder(await checkoutInput([{ productId: a.id, quantity: 2 }, { productId: b.id, quantity: 2 }])),
    );
    expect(error.code).toBe("OUT_OF_STOCK");
    expect(error.details).toEqual({ lines: [{ productId: b.id, variantSku: null, available: 1 }] });
    expect((await getProductById(a.id)).stock).toBe(5);
    expect((await getProductById(b.id)).stock).toBe(1);
    expect(await OrderModel.countDocuments()).toBe(0);
  });

  it("rolls back earlier reservations when a later line loses a race", async () => {
    const category = await makeCategory();
    const a = await makeProduct(category.id, { stock: 5 });
    const b = await makeProduct(category.id, { stock: 1 });
    // Two buyers race for the single unit of B; both also buy A.
    const results = await Promise.allSettled([
      placeOrder(await checkoutInput([{ productId: a.id, quantity: 2 }, { productId: b.id, quantity: 1 }])),
      placeOrder(await checkoutInput([{ productId: a.id, quantity: 2 }, { productId: b.id, quantity: 1 }])),
    ]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0].reason as AppError).code).toBe("OUT_OF_STOCK");
    expect((await getProductById(a.id)).stock).toBe(3); // only the winner's 2 units are gone
    expect((await getProductById(b.id)).stock).toBe(0);
  });

  it("cannot oversell the last unit under concurrency", async () => {
    const category = await makeCategory();
    const p = await makeProduct(category.id, { stock: 1 });
    const results = await Promise.allSettled([
      placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }])),
      placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }])),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect((await getProductById(p.id)).stock).toBe(0);
    expect(await OrderModel.countDocuments()).toBe(1);
  });

  it("cannot oversell the last unit of a variant under concurrency", async () => {
    const category = await makeCategory();
    const p = await makeProduct(category.id, { variants: [{ name: "50 ml", sku: "LAST-50", price: 100, stock: 1 }] });
    const results = await Promise.allSettled([
      placeOrder(await checkoutInput([{ productId: p.id, variantSku: "LAST-50", quantity: 1 }])),
      placeOrder(await checkoutInput([{ productId: p.id, variantSku: "LAST-50", quantity: 1 }])),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const after = await getProductById(p.id);
    expect(after.variants[0].stock).toBe(0);
    expect(after.stock).toBe(0);
  });

  it("rejects unavailable products with VALIDATION_ERROR", async () => {
    const category = await makeCategory();
    const p = await makeProduct(category.id);
    await setProductStatus(p.id, { isActive: false });
    const error = await catchError(placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }])));
    expect(error.code).toBe("VALIDATION_ERROR");
  });
});

describe("order status", () => {
  it("restocks exactly once on cancellation", async () => {
    const category = await makeCategory();
    const p = await makeProduct(category.id, { stock: 5 });
    const v = await makeProduct(category.id, { variants: [{ name: "50 ml", sku: "CX-50", price: 100, stock: 4 }] });
    const { order } = await placeOrder(
      await checkoutInput([{ productId: p.id, quantity: 2 }, { productId: v.id, variantSku: "CX-50", quantity: 3 }]),
    );
    const id = await orderIdFor(order.orderNumber);
    expect((await getProductById(p.id)).stock).toBe(3);

    // Concurrent cancellations: only one may apply.
    const results = await Promise.allSettled([cancelOrder(id, "Customer request"), cancelOrder(id, "Customer request")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await getProductById(p.id)).stock).toBe(5);
    const restored = await getProductById(v.id);
    expect(restored.variants[0].stock).toBe(4);
    expect(restored.stock).toBe(4);

    const error = await catchError(cancelOrder(id));
    expect(error.code).toBe("INVALID_TRANSITION");
    expect((await getProductById(p.id)).stock).toBe(5);

    const cancelled = await getOrderById(id);
    expect(cancelled.orderStatus).toBe("cancelled");
    expect(cancelled.statusHistory.map((h) => h.status)).toEqual(["pending", "cancelled"]);
    expect(cancelled.statusHistory[1].note).toBe("Customer request");
  });

  it("rejects invalid transitions and records valid ones", async () => {
    const category = await makeCategory();
    const p = await makeProduct(category.id, { stock: 5 });
    const { order } = await placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }]));
    const id = await orderIdFor(order.orderNumber);

    expect((await catchError(updateOrderStatus(id, { orderStatus: "delivered" }))).code).toBe("INVALID_TRANSITION");
    await updateOrderStatus(id, { orderStatus: "confirmed" });
    await updateOrderStatus(id, { orderStatus: "shipped", note: "TCS 123" });
    expect((await catchError(updateOrderStatus(id, { orderStatus: "cancelled" }))).code).toBe("INVALID_TRANSITION");
    await updateOrderStatus(id, { orderStatus: "delivered" });
    // Returned does not auto-restock.
    const returned = await updateOrderStatus(id, { orderStatus: "returned" });
    expect(returned.statusHistory.map((h) => h.status)).toEqual(["pending", "confirmed", "shipped", "delivered", "returned"]);
    expect((await getProductById(p.id)).stock).toBe(4);
  });

  it("searches admin orders by order number, name and phone", async () => {
    const category = await makeCategory();
    const p = await makeProduct(category.id, { stock: 10 });
    const { order } = await placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }], { customerName: "Zara Ahmed", phone: "03211112222" }));
    await placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }], { customerName: "Bilal" }));
    expect((await listAdminOrders({ search: "zara" })).total).toBe(1);
    expect((await listAdminOrders({ search: "0321111" })).total).toBe(1);
    expect((await listAdminOrders({ search: order.orderNumber })).items[0].orderNumber).toBe(order.orderNumber);
    expect((await listAdminOrders({ search: "(.*" })).total).toBe(0); // regex is escaped
    expect((await listAdminOrders({ status: "pending" })).total).toBe(2);
  });
});
