import { describe, expect, it } from "vitest";
import {
  CUSTOMER_SESSION_COOKIE,
  SESSION_COOKIE,
  signCustomerSession,
  signSession,
  verifyCustomerSession,
  verifySession,
} from "@/lib/auth";
import { isAppError } from "@/lib/errors";
import { safeAccountRedirect } from "@/lib/utils";
import {
  authenticateCustomer,
  changeCustomerPassword,
  getCustomerForSession,
  registerCustomer,
  revokeCustomerSessions,
  updateCustomerProfile,
} from "@/modules/accounts/account.service";
import { OrderModel } from "@/modules/orders/order.model";
import {
  getCustomerOrder,
  getOrderById,
  listCustomerOrders,
  placeOrder,
  trackOrder,
  updateOrderStatus,
} from "@/modules/orders/order.service";
import { POST as registerPOST } from "@/app/api/v1/account/register/route";
import { GET as accountOrdersGET } from "@/app/api/v1/account/orders/route";
import { GET as accountOrderGET } from "@/app/api/v1/account/orders/[orderNumber]/route";
import { GET as dashboardGET } from "@/app/api/v1/admin/dashboard/route";
import { POST as orderPOST } from "@/app/api/v1/orders/route";
import { POST as trackPOST } from "@/app/api/v1/orders/track/route";
import { checkoutInput, makeCategory, makeProduct } from "./helpers";

const SECRET = process.env.AUTH_SECRET as string;
const ORIGIN = { origin: "http://localhost:3000", host: "localhost:3000" };
const PASSWORD = "burger-lover-1";

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (isAppError(error)) return error.code;
    throw error;
  }
  return "OK";
}

function register(overrides: Record<string, unknown> = {}) {
  return registerCustomer({ name: "Ayesha Khan", email: "Ayesha@Example.com", phone: "0300-1234567", password: PASSWORD, ...overrides });
}

async function orderableProduct() {
  const category = await makeCategory();
  return makeProduct(category.id, { price: 2000, stock: 10 });
}

describe("customer session tokens", () => {
  it("are not interchangeable with admin tokens", async () => {
    const payload = { sub: "a".repeat(24), email: "x@example.com", ver: 1 };
    const customerToken = await signCustomerSession(payload, SECRET);
    const adminToken = await signSession(payload, SECRET);
    expect(await verifyCustomerSession(customerToken, SECRET)).toEqual(payload);
    expect(await verifySession(customerToken, SECRET)).toBeNull();
    expect(await verifyCustomerSession(adminToken, SECRET)).toBeNull();
  });

  it("a customer cookie cannot open admin routes", async () => {
    const { token } = await register();
    const response = await dashboardGET(
      new Request("http://localhost:3000/api/v1/admin/dashboard", { headers: { cookie: `${SESSION_COOKIE}=${token}` } }),
    );
    expect(response.status).toBe(401);
  });
});

describe("registration and sign-in", () => {
  it("registers with a normalised email and phone and never exposes the password hash", async () => {
    const { account, token } = await register();
    expect(account).toMatchObject({ name: "Ayesha Khan", email: "ayesha@example.com", phone: "03001234567" });
    expect(account).not.toHaveProperty("passwordHash");
    const payload = await verifyCustomerSession(token, SECRET);
    expect(await getCustomerForSession(payload!)).toMatchObject({ id: account.id });
  });

  it("rejects a duplicate email and weak passwords", async () => {
    await register();
    const dup = await register({ email: "ayesha@example.com" }).catch((e: unknown) => e);
    expect(isAppError(dup) && dup.code).toBe("VALIDATION_ERROR");
    expect(isAppError(dup) && (dup.details as { fieldErrors: Record<string, string[]> }).fieldErrors.email).toBeDefined();
    expect(await codeOf(register({ email: "b@example.com", password: "short" }))).toBe("VALIDATION_ERROR");
  });

  it("signs in case-insensitively and gives the same error for wrong password and unknown email", async () => {
    await register();
    const { account } = await authenticateCustomer({ email: "AYESHA@example.com", password: PASSWORD });
    expect(account.email).toBe("ayesha@example.com");
    const wrong = await authenticateCustomer({ email: "ayesha@example.com", password: "nope-nope" }).catch((e: Error) => e.message);
    const unknown = await authenticateCustomer({ email: "nobody@example.com", password: PASSWORD }).catch((e: Error) => e.message);
    expect(wrong).toBe("Invalid email or password");
    expect(unknown).toBe(wrong);
  });

  it("logout and password change revoke existing sessions", async () => {
    const { account, token } = await register();
    const payload = (await verifyCustomerSession(token, SECRET))!;
    await revokeCustomerSessions(account.id);
    expect(await getCustomerForSession(payload)).toBeNull();

    const { token: second } = await authenticateCustomer({ email: "ayesha@example.com", password: PASSWORD });
    const secondPayload = (await verifyCustomerSession(second, SECRET))!;
    expect(await codeOf(changeCustomerPassword(account.id, { currentPassword: "wrong-pass", newPassword: "new-password-1" }))).toBe(
      "VALIDATION_ERROR",
    );
    const changed = await changeCustomerPassword(account.id, { currentPassword: PASSWORD, newPassword: "new-password-1" });
    expect(await getCustomerForSession(secondPayload)).toBeNull();
    expect(await getCustomerForSession((await verifyCustomerSession(changed.token, SECRET))!)).not.toBeNull();
    expect(await codeOf(authenticateCustomer({ email: "ayesha@example.com", password: "new-password-1" }))).toBe("OK");
  });

  it("updates the profile and saved address", async () => {
    const { account } = await register();
    const updated = await updateCustomerProfile(account.id, {
      name: "Ayesha K",
      phone: "+92 321 7654321",
      shippingAddress: "House 12, Street 4, DHA Phase 5",
      city: "Lahore",
      province: "Punjab",
      postalCode: "54000",
    });
    expect(updated).toMatchObject({ name: "Ayesha K", phone: "03217654321", city: "Lahore", province: "Punjab" });
    expect(await codeOf(updateCustomerProfile(account.id, { name: "Ayesha", phone: "123" }))).toBe("VALIDATION_ERROR");
  });
});

describe("orders and accounts", () => {
  it("links an order to the account only when a customer id is given, and lists only that customer's orders", async () => {
    const product = await orderableProduct();
    const a = await register();
    const b = await register({ email: "bilal@example.com", name: "Bilal Ahmed" });

    const mine = await placeOrder(await checkoutInput([{ productId: product.id, quantity: 1 }]), { customerId: a.account.id });
    await placeOrder(await checkoutInput([{ productId: product.id, quantity: 1 }])); // guest
    await placeOrder(await checkoutInput([{ productId: product.id, quantity: 2 }]), { customerId: b.account.id });

    const listA = await listCustomerOrders(a.account.id);
    expect(listA.total).toBe(1);
    expect(listA.items[0].orderNumber).toBe(mine.order.orderNumber);
    expect(listA.items[0]).not.toHaveProperty("adminNote");
    expect(listA.items[0]).not.toHaveProperty("id");

    expect((await getCustomerOrder(a.account.id, mine.order.orderNumber)).orderNumber).toBe(mine.order.orderNumber);
    expect(await codeOf(getCustomerOrder(b.account.id, mine.order.orderNumber))).toBe("NOT_FOUND");
    expect(await codeOf(getCustomerOrder(a.account.id, "not-an-order"))).toBe("NOT_FOUND");

    const doc = await OrderModel.findOne({ orderNumber: mine.order.orderNumber }).lean();
    expect((await getOrderById(String(doc!._id))).customerId).toBe(a.account.id);
  });

  it("an invalid customer id falls back to a guest order", async () => {
    const product = await orderableProduct();
    const { order } = await placeOrder(await checkoutInput([{ productId: product.id, quantity: 1 }]), { customerId: "nope" });
    const doc = await OrderModel.findOne({ orderNumber: order.orderNumber }).lean();
    expect(doc?.customerId ?? null).toBeNull();
  });

  it("the order route links the signed-in customer from the cookie and ignores a customerId in the body", async () => {
    const product = await orderableProduct();
    const a = await register();
    const b = await register({ email: "bilal@example.com" });
    const response = await orderPOST(
      new Request("http://localhost:3000/api/v1/orders", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: `${CUSTOMER_SESSION_COOKIE}=${a.token}` },
        body: JSON.stringify({ ...await checkoutInput([{ productId: product.id, quantity: 1 }]), customerId: b.account.id }),
      }),
    );
    expect(response.status).toBe(201);
    expect((await listCustomerOrders(a.account.id)).total).toBe(1);
    expect((await listCustomerOrders(b.account.id)).total).toBe(0);

    const guest = await orderPOST(
      new Request("http://localhost:3000/api/v1/orders", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: `${CUSTOMER_SESSION_COOKIE}=garbage` },
        body: JSON.stringify(await checkoutInput([{ productId: product.id, quantity: 1 }])),
      }),
    );
    expect(guest.status).toBe(201);
  });

  it("account order routes require a session", async () => {
    const anonymous = await accountOrdersGET(new Request("http://localhost:3000/api/v1/account/orders"));
    expect(anonymous.status).toBe(401);

    const register201 = await registerPOST(
      new Request("http://localhost:3000/api/v1/account/register", {
        method: "POST",
        headers: { "content-type": "application/json", ...ORIGIN },
        body: JSON.stringify({ name: "Sana Malik", email: "sana@example.com", phone: "03331234567", password: PASSWORD }),
      }),
    );
    expect(register201.status).toBe(201);
    const setCookie = register201.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${CUSTOMER_SESSION_COOKIE}=`);
    expect(setCookie.toLowerCase()).toContain("httponly");
    const cookie = setCookie.split(";")[0];

    const list = await accountOrdersGET(new Request("http://localhost:3000/api/v1/account/orders", { headers: { cookie } }));
    expect(list.status).toBe(200);
    expect(await list.json()).toMatchObject({ success: true, data: [], meta: { total: 0 } });

    const missing = await accountOrderGET(new Request("http://localhost:3000/api/v1/account/orders/TS-261114-AAAAA", { headers: { cookie } }), {
      params: Promise.resolve({ orderNumber: "TS-261114-AAAAA" }),
    });
    expect(missing.status).toBe(404);
  });

  it("registration is blocked cross-site", async () => {
    const response = await registerPOST(
      new Request("http://localhost:3000/api/v1/account/register", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://evil.example", host: "localhost:3000" },
        body: JSON.stringify({ name: "Sana Malik", email: "sana@example.com", phone: "03331234567", password: PASSWORD }),
      }),
    );
    expect(response.status).toBe(403);
  });
});

describe("order tracking", () => {
  it("requires the matching phone, accepts any phone format, and hides internal data", async () => {
    const product = await orderableProduct();
    const { order } = await placeOrder(await checkoutInput([{ productId: product.id, quantity: 1 }], { phone: "0300 1234567" }));
    const doc = await OrderModel.findOne({ orderNumber: order.orderNumber }).lean();
    await updateOrderStatus(String(doc!._id), { orderStatus: "confirmed", note: "internal: called customer" });

    const tracked = await trackOrder({ orderNumber: order.orderNumber.toLowerCase(), phone: "+923001234567" });
    expect(tracked.orderStatus).toBe("confirmed");
    expect(tracked.timeline.map((e) => e.status)).toEqual(["pending", "confirmed"]);
    expect(JSON.stringify(tracked)).not.toContain("internal");
    for (const key of ["shippingAddress", "email", "adminNote", "phone", "customerName", "id"]) {
      expect(tracked).not.toHaveProperty(key);
    }

    const wrongPhone = await trackOrder({ orderNumber: order.orderNumber, phone: "03009999999" }).catch((e: Error) => e.message);
    const wrongNumber = await trackOrder({ orderNumber: "TS-000000-ZZZZZ", phone: "03001234567" }).catch((e: Error) => e.message);
    expect(wrongPhone).toBe(wrongNumber);
    expect(await codeOf(trackOrder({ orderNumber: "bad", phone: "03001234567" }))).toBe("VALIDATION_ERROR");
  });

  it("the tracking endpoint is rate limited", async () => {
    let last: Response | null = null;
    for (let i = 0; i < 16; i++) {
      last = await trackPOST(
        new Request("http://localhost:3000/api/v1/orders/track", {
          method: "POST",
          headers: { "x-forwarded-for": "203.0.113.9" },
          body: JSON.stringify({ orderNumber: "TS-000000-ZZZZZ", phone: "03001234567" }),
        }),
      );
    }
    expect(last?.status).toBe(429);
  });
});

describe("safeAccountRedirect", () => {
  it("only allows on-site storefront paths", () => {
    expect(safeAccountRedirect("/checkout")).toBe("/checkout");
    expect(safeAccountRedirect("/account/orders/TS-1?x=1")).toBe("/account/orders/TS-1?x=1");
    for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "/admin/dashboard", "/api/v1/orders", "/account/login", "", null, undefined]) {
      expect(safeAccountRedirect(bad)).toBeNull();
    }
  });
});
