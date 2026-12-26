import { randomBytes, randomUUID } from "node:crypto";
import { createCategory } from "@/modules/categories/category.service";
import { createProduct } from "@/modules/products/product.service";
import { OrderFileModel } from "@/modules/order-files/order-file.model";
import { updateSettings } from "@/modules/settings/settings.service";
import type { CheckoutInput } from "@/modules/orders/order.validation";
import type { ProductCreateInput } from "@/modules/products/product.validation";

/** Test fixtures. These exist only inside the in-memory test database. */
export async function makeCategory(overrides: Record<string, unknown> = {}) {
  return createCategory({ name: `Test Category ${randomUUID().slice(0, 6)}`, isActive: true, ...overrides });
}

let skuCounter = 0;
export async function makeProduct(categoryId: string, overrides: Partial<ProductCreateInput> = {}) {
  skuCounter += 1;
  return createProduct({
    name: `Test Product ${skuCounter}`,
    sku: `TST-${skuCounter}-${randomUUID().slice(0, 4)}`,
    categoryId,
    price: 1000,
    stock: 10,
    isActive: true,
    ...overrides,
  });
}

/** An uploaded, not-yet-claimed order file (payment receipt or design), as POST /order-files would store it. */
export async function makeOrderFile(kind: "receipt" | "design" = "receipt", name = "receipt.png") {
  const doc = await OrderFileModel.create({
    key: randomBytes(24).toString("base64url"),
    kind,
    data: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    contentType: "image/png",
    size: 8,
    originalName: name,
    orderId: null,
    expiresAt: new Date(Date.now() + 60_000),
  });
  return { key: doc.key, name: doc.originalName, size: doc.size };
}

/** Make sure a payment account is configured so checkout accepts "jazzcash". */
export async function ensurePaymentAccount() {
  await updateSettings({ jazzcashEnabled: true, jazzcashTitle: "The Shack", jazzcashNumber: "0300-1234567", jazzcashQrUrl: "/api/v1/media/test-qr" });
}

/** A valid advance-payment checkout: uploads a fresh receipt and configures a payment account. */
export async function checkoutInput(items: CheckoutInput["items"], overrides: Partial<CheckoutInput> = {}): Promise<CheckoutInput> {
  await ensurePaymentAccount();
  const receipt = await makeOrderFile("receipt");
  return {
    customerName: "Test Customer",
    phone: "0300 1234567",
    email: "test@example.com",
    shippingAddress: "House 1, Street 2, Test Block",
    city: "Lahore",
    province: "Punjab",
    items,
    paymentMethod: "jazzcash",
    receiptKey: receipt.key,
    idempotencyKey: randomUUID(),
    ...overrides,
  };
}
