import { describe, expect, it } from "vitest";
import { pickProvided } from "@/lib/validations";
import { generateOrderNumber } from "@/modules/orders/order.service";
import { countsAsRevenue } from "@/modules/orders/order.revenue";
import { canTransition } from "@/modules/orders/order.types";
import { checkoutSchema, phoneSchema } from "@/modules/orders/order.validation";
import { productCreateSchema, productUpdateSchema } from "@/modules/products/product.validation";
import { calculateCharges } from "@/modules/settings/settings.types";
import { settingsUpdateSchema } from "@/modules/settings/settings.validation";

const charges = { deliveryFee: 250, freeDeliveryThreshold: 5000 as number | null, taxEnabled: false, taxRateBps: 0 };

describe("calculateCharges", () => {
  it("full advance: adds the delivery fee below the free-delivery minimum", () => {
    expect(calculateCharges(1000, charges)).toEqual({ deliveryFee: 250, tax: 0, total: 1250, payNow: 1250, balanceDue: 0 });
  });
  it("full advance: free delivery at or above the minimum", () => {
    expect(calculateCharges(5000, charges)).toEqual({ deliveryFee: 0, tax: 0, total: 5000, payNow: 5000, balanceDue: 0 });
  });
  it("charges no delivery on an empty cart", () => {
    expect(calculateCharges(0, charges).total).toBe(0);
    expect(calculateCharges(0, charges, "partial").total).toBe(0);
  });
  it("charges delivery on both plans when no free-delivery minimum is set", () => {
    const noPromo = { ...charges, freeDeliveryThreshold: null };
    expect(calculateCharges(1000, noPromo)).toEqual({ deliveryFee: 250, tax: 0, total: 1250, payNow: 1250, balanceDue: 0 });
    expect(calculateCharges(1000, noPromo, "partial")).toEqual({ deliveryFee: 250, tax: 0, total: 1250, payNow: 750, balanceDue: 500 });
  });
  it("worked examples: both plans always add up to the same total", () => {
    const noPromo = { ...charges, freeDeliveryThreshold: null };
    // [subtotal, 100% pay now, 50% pay now, 50% balance]
    const cases: [number, number, number, number][] = [
      [1000, 1250, 750, 500],
      [2500, 2750, 1500, 1250],
      [3450, 3700, 1975, 1725],
      [10_000, 10_250, 5250, 5000],
    ];
    for (const [subtotal, fullNow, halfNow, halfLater] of cases) {
      const full = calculateCharges(subtotal, noPromo, "full");
      const half = calculateCharges(subtotal, noPromo, "partial");
      expect([full.payNow, half.payNow, half.balanceDue]).toEqual([fullNow, halfNow, halfLater]);
      expect(full.total).toBe(half.total);
      expect(half.payNow + half.balanceDue).toBe(full.payNow);
    }
  });
  it("free-delivery minimum applies to the 50% plan as well", () => {
    expect(calculateCharges(6000, charges, "partial")).toEqual({ deliveryFee: 0, tax: 0, total: 6000, payNow: 3000, balanceDue: 3000 });
  });
  it("50% advance: always charges delivery and splits the goods in half", () => {
    expect(calculateCharges(2250, { ...charges, freeDeliveryThreshold: null }, "partial")).toEqual({
      deliveryFee: 250,
      tax: 0,
      total: 2500,
      payNow: 1375, // 1,125 (half of 2,250) + 250 delivery
      balanceDue: 1125,
    });
    // Odd totals round the advance up, so the balance is never more than half.
    expect(calculateCharges(999, { ...charges, deliveryFee: 0 }, "partial")).toMatchObject({ payNow: 500, balanceDue: 499 });
  });
  it("applies tax in basis points, rounded to whole rupees", () => {
    expect(calculateCharges(999, { ...charges, taxEnabled: true, taxRateBps: 1700 })).toEqual({
      deliveryFee: 250,
      tax: 170,
      total: 1419,
      payNow: 1419,
      balanceDue: 0,
    });
  });
  it("ignores the tax rate when tax is disabled", () => {
    expect(calculateCharges(1000, { ...charges, taxRateBps: 1700 }).tax).toBe(0);
  });
});

describe("canTransition", () => {
  it("allows the normal fulfilment flow", () => {
    expect(canTransition("pending", "confirmed")).toBe(true);
    expect(canTransition("confirmed", "processing")).toBe(true);
    expect(canTransition("processing", "shipped")).toBe(true);
    expect(canTransition("shipped", "delivered")).toBe(true);
    expect(canTransition("delivered", "returned")).toBe(true);
  });
  it("rejects skipping, going backwards and leaving terminal states", () => {
    expect(canTransition("pending", "delivered")).toBe(false);
    expect(canTransition("shipped", "pending")).toBe(false);
    expect(canTransition("shipped", "cancelled")).toBe(false);
    expect(canTransition("cancelled", "pending")).toBe(false);
    expect(canTransition("returned", "delivered")).toBe(false);
  });
});

describe("countsAsRevenue", () => {
  it("follows the revenue definition", () => {
    expect(countsAsRevenue({ orderStatus: "delivered", paymentStatus: "unpaid" })).toBe(true);
    expect(countsAsRevenue({ orderStatus: "confirmed", paymentStatus: "paid" })).toBe(true);
    expect(countsAsRevenue({ orderStatus: "pending", paymentStatus: "unpaid" })).toBe(false);
    expect(countsAsRevenue({ orderStatus: "cancelled", paymentStatus: "paid" })).toBe(false);
    expect(countsAsRevenue({ orderStatus: "returned", paymentStatus: "paid" })).toBe(false);
    expect(countsAsRevenue({ orderStatus: "delivered", paymentStatus: "refunded" })).toBe(false);
  });
});

describe("generateOrderNumber", () => {
  it("uses TS-YYMMDD-XXXXX with the Asia/Karachi date", () => {
    // 2026-03-04 20:30 UTC is already 2026-03-05 01:30 in Karachi.
    const number = generateOrderNumber(new Date("2026-03-04T20:30:00Z"));
    expect(number).toMatch(/^TS-260305-[0-9A-HJKMNP-TV-Z]{5}$/);
  });
});

describe("checkout validation", () => {
  const valid = {
    customerName: "Ayesha Khan",
    phone: "0300-1234567",
    shippingAddress: "House 12, Street 4, Gulberg III",
    city: "Lahore",
    email: "ayesha@example.com",
    items: [{ productId: "a".repeat(24), quantity: 1 }],
    paymentMethod: "easypaisa",
    receiptKey: "A".repeat(32),
    idempotencyKey: "123e4567-e89b-12d3-a456-426614174000",
  };

  it("accepts a valid checkout and normalises the phone", () => {
    const result = checkoutSchema.safeParse(valid);
    expect(result.success).toBe(true);
    expect(result.data?.phone).toBe("03001234567");
    expect(result.data?.items[0].variantSku).toBeNull();
  });
  it("accepts Pakistani phone formats", () => {
    for (const phone of ["03001234567", "+923001234567", "923001234567", "0300 123 4567"]) {
      expect(phoneSchema.safeParse(phone).success).toBe(true);
    }
  });
  it("rejects invalid phone numbers", () => {
    for (const phone of ["12345", "abcdefghijk", "+14155550123", "0300123"]) {
      expect(checkoutSchema.safeParse({ ...valid, phone }).success).toBe(false);
    }
  });
  it("rejects empty carts, bad quantities and missing idempotency keys", () => {
    expect(checkoutSchema.safeParse({ ...valid, items: [] }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, items: [{ productId: "a".repeat(24), quantity: 0 }] }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, items: [{ productId: "not-an-id", quantity: 1 }] }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, idempotencyKey: undefined }).success).toBe(false);
  });
  it("requires an email, a payment method and a payment receipt, and never accepts COD", () => {
    expect(checkoutSchema.safeParse({ ...valid, email: "" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, receiptKey: undefined }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, receiptKey: "../../etc/passwd" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, paymentMethod: undefined }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, paymentMethod: "cod" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, paymentPlan: "partial" }).data?.paymentPlan).toBe("partial");
    expect(checkoutSchema.safeParse(valid).data?.paymentPlan).toBe("full");
  });
  it("ignores client-sent prices (not part of the schema output)", () => {
    const result = checkoutSchema.safeParse({ ...valid, items: [{ productId: "a".repeat(24), quantity: 1, price: 1 }] });
    expect(result.success).toBe(true);
    expect(result.data?.items[0]).not.toHaveProperty("price");
  });
});

describe("product validation", () => {
  const base = { name: "Oud Noir", sku: "oud-1", categoryId: "b".repeat(24), price: 5000 };

  it("uppercases SKU and accepts a valid product", () => {
    const result = productCreateSchema.safeParse(base);
    expect(result.success).toBe(true);
    expect(result.data?.sku).toBe("OUD-1");
  });
  it("rejects a sale price that is not lower than the price", () => {
    expect(productCreateSchema.safeParse({ ...base, salePrice: 5000 }).success).toBe(false);
    expect(productCreateSchema.safeParse({ ...base, salePrice: 6000 }).success).toBe(false);
    expect(productCreateSchema.safeParse({ ...base, salePrice: 4500 }).success).toBe(true);
  });
  it("rejects non-integer and zero prices", () => {
    expect(productCreateSchema.safeParse({ ...base, price: 99.5 }).success).toBe(false);
    expect(productCreateSchema.safeParse({ ...base, price: 0 }).success).toBe(false);
  });
  it("rejects duplicate variant SKUs and bad variant sale prices", () => {
    const variant = { name: "50 ml", sku: "OUD-50", price: 5000, stock: 1 };
    expect(productCreateSchema.safeParse({ ...base, variants: [variant, variant] }).success).toBe(false);
    expect(productCreateSchema.safeParse({ ...base, variants: [{ ...variant, salePrice: 5000 }] }).success).toBe(false);
  });
  it("treats empty / zero sale price as no sale", () => {
    expect(productCreateSchema.parse({ ...base, salePrice: "" }).salePrice).toBeNull();
    expect(productCreateSchema.parse({ ...base, salePrice: 0 }).salePrice).toBeNull();
  });
  it("pickProvided keeps only keys sent in a partial update", () => {
    const raw = { name: "New name" };
    const parsed = productUpdateSchema.parse(raw);
    expect(pickProvided(parsed, raw)).toEqual({ name: "New name" });
  });
});

describe("settings validation", () => {
  it("rejects fractional delivery fees, non-PKR currency and bad URLs", () => {
    expect(settingsUpdateSchema.safeParse({ deliveryFee: 10.5 }).success).toBe(false);
    expect(settingsUpdateSchema.safeParse({ currency: "USD" }).success).toBe(false);
    expect(settingsUpdateSchema.safeParse({ instagramUrl: "http://insecure.example" }).success).toBe(false);
    expect(settingsUpdateSchema.safeParse({ contactEmail: "nope" }).success).toBe(false);
    expect(settingsUpdateSchema.safeParse({ taxRateBps: 20_000 }).success).toBe(false);
  });
  it("accepts a valid partial update and maps an empty threshold to null", () => {
    const result = settingsUpdateSchema.safeParse({ deliveryFee: 200, freeDeliveryThreshold: "" });
    expect(result.success).toBe(true);
    expect(result.data?.freeDeliveryThreshold).toBeNull();
  });
});
