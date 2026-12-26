/**
 * Regression tests for defects found during the QA pass (runtime QA + independent
 * code review). Each test reproduces the original failure scenario.
 */
import { describe, expect, it } from "vitest";
import { isAppError } from "@/lib/errors";
import { hashPassword } from "@/lib/password";
import { clientIp } from "@/lib/rate-limit";
import { safeAdminRedirect } from "@/lib/utils";
import { urlSchema } from "@/lib/validations";
import { AdminUserModel } from "@/modules/admin/admin.model";
import { authenticate } from "@/modules/admin/admin.service";
import { MAX_FAILED_LOGINS } from "@/modules/admin/admin.types";
import { listCustomers } from "@/modules/customers/customer.service";
import { OrderModel } from "@/modules/orders/order.model";
import {
  listAdminOrders,
  placeOrder,
  updateOrderStatus,
  updatePaymentStatus,
} from "@/modules/orders/order.service";
import { allowedPaymentStatuses } from "@/modules/orders/order.types";
import { phoneSchema } from "@/modules/orders/order.validation";
import { createProduct, getProductById, updateProduct } from "@/modules/products/product.service";
import { listPublicProducts } from "@/modules/products/product.service";
import { POST as loginPOST } from "@/app/api/v1/auth/login/route";
import { checkoutInput, makeCategory, makeProduct } from "./helpers";

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (isAppError(error)) return error.code;
    throw error;
  }
  return "OK";
}

async function orderId(orderNumber: string): Promise<string> {
  const doc = await OrderModel.findOne({ orderNumber }).lean();
  return String(doc!._id);
}

describe("product edits never overwrite stock sold meanwhile", () => {
  it("applies simple-product stock edits as a delta against the form baseline", async () => {
    const cat = await makeCategory();
    const p = await makeProduct(cat.id, { stock: 10 });
    // Admin opens the edit form (baseline 10); a customer then buys 3.
    await placeOrder(await checkoutInput([{ productId: p.id, quantity: 3 }]));
    // Admin saves an unrelated edit with the stock field still showing 10.
    const afterTypo = await updateProduct(p.id, { description: "Fixed typo", stock: 10, stockBaseline: { stock: 10, variants: {} } });
    expect(afterTypo.stock).toBe(7);
    // Admin then restocks +5 from the refreshed form (baseline 7).
    const restocked = await updateProduct(p.id, { stock: 12, stockBaseline: { stock: 7, variants: {} } });
    expect(restocked.stock).toBe(12);
  });

  it("applies variant stock edits as deltas and keeps the total in sync", async () => {
    const cat = await makeCategory();
    const p = await createProduct({
      name: "Delta Variant",
      sku: "DLT-V",
      categoryId: cat.id,
      price: 1,
      isActive: true,
      variants: [
        { name: "50 ml", sku: "DLT-50", price: 3000, stock: 5 },
        { name: "100 ml", sku: "DLT-100", price: 5000, stock: 5 },
      ],
    });
    const baseline = { stock: 10, variants: { "DLT-50": 5, "DLT-100": 5 } };
    await placeOrder(await checkoutInput([{ productId: p.id, variantSku: "DLT-50", quantity: 2 }]));
    const updated = await updateProduct(p.id, {
      variants: [
        { name: "50 ml", sku: "DLT-50", price: 3200, stock: 5 }, // untouched stock field
        { name: "100 ml", sku: "DLT-100", price: 5000, stock: 8 }, // admin added 3
      ],
      stockBaseline: baseline,
    });
    expect(updated.variants.find((v) => v.sku === "DLT-50")?.stock).toBe(3);
    expect(updated.variants.find((v) => v.sku === "DLT-100")?.stock).toBe(8);
    expect(updated.stock).toBe(11);
    expect(updated.price).toBe(3200);
  });

  it("refuses a stale edit that would make stock negative", async () => {
    const cat = await makeCategory();
    const p = await makeProduct(cat.id, { stock: 3 });
    await placeOrder(await checkoutInput([{ productId: p.id, quantity: 3 }]));
    // Admin (baseline 3) tries to reduce stock by 2, but only 0 remain.
    expect(await codeOf(updateProduct(p.id, { stock: 1, stockBaseline: { stock: 3, variants: {} } }))).toBe("CONFLICT");
    expect((await getProductById(p.id)).stock).toBe(0);
  });

  it("unrelated edits without stock fields leave stock alone", async () => {
    const cat = await makeCategory();
    const p = await makeProduct(cat.id, { stock: 4 });
    await placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }]));
    expect((await updateProduct(p.id, { name: "Renamed" })).stock).toBe(3);
  });
});

describe("SKU uniqueness across products and variants", () => {
  it("rejects a product SKU equal to another product's variant SKU, and vice versa", async () => {
    const cat = await makeCategory();
    await createProduct({ name: "Has Variant", sku: "UNQ-P", categoryId: cat.id, price: 1, variants: [{ name: "S", sku: "UNQ-V", price: 100, stock: 1 }] });
    const other = await makeProduct(cat.id);
    expect(await codeOf(updateProduct(other.id, { sku: "UNQ-V" }))).toBe("CONFLICT");
    expect(await codeOf(makeProduct(cat.id, { sku: "UNQ-V" }))).toBe("CONFLICT");
    expect(
      await codeOf(updateProduct(other.id, { variants: [{ name: "X", sku: "UNQ-P", price: 100, stock: 1 }] })),
    ).toBe("CONFLICT");
  });

  it("rejects a variant SKU equal to its own product SKU", async () => {
    const cat = await makeCategory();
    expect(
      await codeOf(createProduct({ name: "Self", sku: "SELF-1", categoryId: cat.id, price: 1, variants: [{ name: "A", sku: "SELF-1", price: 10, stock: 1 }] })),
    ).toBe("VALIDATION_ERROR");
  });
});

describe("idempotency key reuse", () => {
  it("returns the same order for an identical retry but refuses a changed payload", async () => {
    const cat = await makeCategory();
    const a = await makeProduct(cat.id, { stock: 10 });
    const b = await makeProduct(cat.id, { stock: 10 });
    const first = await checkoutInput([{ productId: a.id, quantity: 1 }]);
    const placed = await placeOrder(first);
    const retry = await placeOrder({ ...first });
    expect(retry.duplicate).toBe(true);
    expect(retry.order.orderNumber).toBe(placed.order.orderNumber);

    const changed = { ...first, items: [{ productId: a.id, quantity: 1 }, { productId: b.id, quantity: 1 }] };
    expect(await codeOf(placeOrder(changed))).toBe("CONFLICT");
    expect((await getProductById(b.id)).stock).toBe(10);
  });
});

describe("customers", () => {
  it("search shows full totals, not only the orders matching the search", async () => {
    const cat = await makeCategory();
    const p = await makeProduct(cat.id, { price: 1000, stock: 20 });
    await placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }], { customerName: "Ayesha Khan", phone: "03005556667" }));
    await placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }], { customerName: "A. Khan", phone: "+92 300 5556667" }));
    const result = await listCustomers({ search: "Ayesha" });
    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({ phone: "03005556667", orderCount: 2 });
  });

  it("normalises +92 numbers to the local 03 form", () => {
    expect(phoneSchema.parse("+92 321 7654321")).toBe("03217654321");
    expect(phoneSchema.parse("923217654321")).toBe("03217654321");
    expect(phoneSchema.parse("0321-7654321")).toBe("03217654321");
  });
});

describe("payment status rules", () => {
  it("blocks paying a cancelled order and refunding an unpaid one", async () => {
    const cat = await makeCategory();
    const p = await makeProduct(cat.id);
    const o = await placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }]));
    const id = await orderId(o.order.orderNumber);
    expect(await codeOf(updatePaymentStatus(id, { paymentStatus: "refunded" }))).toBe("INVALID_TRANSITION");
    await updateOrderStatus(id, { orderStatus: "cancelled" });
    expect(await codeOf(updatePaymentStatus(id, { paymentStatus: "paid" }))).toBe("INVALID_TRANSITION");
    expect(allowedPaymentStatuses({ orderStatus: "cancelled", paymentStatus: "unpaid" })).toEqual(["pending_verification"]);
    expect(allowedPaymentStatuses({ orderStatus: "cancelled", paymentStatus: "pending_verification", paymentPlan: "partial" })).toEqual([
      "rejected",
    ]);
    expect(allowedPaymentStatuses({ orderStatus: "delivered", paymentStatus: "paid", paymentPlan: "full" })).toEqual(["unpaid", "refunded"]);
    expect(allowedPaymentStatuses({ orderStatus: "pending", paymentStatus: "pending_verification", paymentPlan: "full" })).toEqual([
      "paid",
      "rejected",
    ]);
  });
});

describe("input validation hardening", () => {
  it("rejects impossible calendar dates and absurd page numbers instead of crashing", async () => {
    expect(await codeOf(listAdminOrders({ from: "2026-13-45" }))).toBe("VALIDATION_ERROR");
    expect(await codeOf(listAdminOrders({ to: "2026-02-31" }))).toBe("VALIDATION_ERROR");
    expect(await codeOf(listAdminOrders({ from: "2026-02-28" }))).toBe("OK");
    expect(await codeOf(listPublicProducts({ page: "1e300" }))).toBe("VALIDATION_ERROR");
  });

  it("rejects protocol-relative and javascript URLs", () => {
    for (const bad of ["//evil.com/x.png", "/\\evil.com", "javascript:alert(1)", "http://insecure.example/a.png", "https://"]) {
      expect(urlSchema.safeParse(bad).success, bad).toBe(false);
    }
    for (const good of ["https://res.cloudinary.com/a/b.jpg", "/images/hero.jpg"]) {
      expect(urlSchema.safeParse(good).success, good).toBe(true);
    }
  });

  it("only allows same-site /admin post-login redirects", () => {
    expect(safeAdminRedirect("/admin/orders?status=pending")).toBe("/admin/orders?status=pending");
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "/admin/../shop", "/admin/login", "/shop", "", null]) {
      expect(safeAdminRedirect(bad), String(bad)).toBeNull();
    }
  });
});

describe("rate limiting & lockout", () => {
  it("takes the client IP only from trusted positions", () => {
    expect(clientIp(new Headers({ "x-nf-client-connection-ip": "198.51.100.1", "x-forwarded-for": "1.1.1.1" }))).toBe("198.51.100.1");
    // The left-most hop is client-supplied; the right-most is appended by our proxy.
    expect(clientIp(new Headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" }))).toBe("203.0.113.9");
    expect(clientIp(new Headers())).toBe("unknown");
  });

  it("an attacker locking the account cannot lock the owner out of their own device", async () => {
    const email = "lock-test@example.com";
    const password = "owner password is long";
    await AdminUserModel.create({ name: "Owner", email, passwordHash: await hashPassword(password), role: "owner" });
    const login = (ip: string, pw: string) =>
      loginPOST(
        new Request("http://localhost:3000/api/v1/auth/login", {
          method: "POST",
          headers: { "content-type": "application/json", origin: "http://localhost:3000", host: "localhost:3000", "x-forwarded-for": ip },
          body: JSON.stringify({ email, password: pw }),
        }),
      );

    for (let i = 0; i < MAX_FAILED_LOGINS; i++) expect((await login("203.0.113.66", "wrong guess")).status).toBe(401);
    // The attacker's client is now throttled …
    expect((await login("203.0.113.66", password)).status).toBe(429);
    // … and the account-wide lock is set, but the owner's clean device still gets in.
    const locked = await AdminUserModel.findOne({ email }).lean();
    expect(locked?.lockedUntil && new Date(locked.lockedUntil).getTime()).toBeGreaterThan(Date.now());
    expect((await login("198.51.100.20", password)).status).toBe(200);
    // Without the HTTP layer's vouching, the service still enforces the lock.
    await AdminUserModel.updateOne({ email }, { $set: { lockedUntil: new Date(Date.now() + 60_000) } });
    expect(await codeOf(authenticate({ email, password }))).toBe("UNAUTHORIZED");
  });
});
