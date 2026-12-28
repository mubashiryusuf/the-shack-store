import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STORE_INFO } from "@/content/store-info";
import { getOpenStatus, menuOrderMessage, whatsappLink } from "@/content/business";
import { dishPhoto } from "@/content/food";
import { MENU } from "@/content/menu";
import { hashPassword } from "@/lib/password";
import { AdminUserModel } from "@/modules/admin/admin.model";
import { PickupModel, PickupSlotModel } from "@/modules/pickups/pickup.model";
import { staffOrderEmail } from "@/modules/pickups/pickup.notifications";
import { PICKUP_RULES, addDays, formatPickup, formatTime, isPickable, kitchenNow, pickupDates, restaurantNow, slotsForDate } from "@/modules/pickups/pickup.rules";
import { cancelOwnPickup, createPickup, createStaffPickup, getPickupDays, getPickupsOverview, listPickups, lookupPickup, setPickupStatus } from "@/modules/pickups/pickup.service";
import { normalizePhone } from "@/modules/pickups/pickup.validation";
import { whatsappOrderMessage } from "@/components/order/whatsapp-order";
import { searchDishes } from "@/components/order/search-dishes";
import { ProductModel } from "@/modules/products/product.model";
import { POST as orderPOST } from "@/app/api/v1/pickups/route";
import { GET as slotsGET } from "@/app/api/v1/pickups/slots/route";
import { POST as lookupPOST } from "@/app/api/v1/pickups/lookup/route";
import { GET as adminGET, POST as adminPOST } from "@/app/api/v1/admin/pickups/route";
import { PATCH as adminPATCH } from "@/app/api/v1/admin/pickups/[id]/route";
import { POST as loginPOST } from "@/app/api/v1/auth/login/route";

/** Ordering on the website is switched off for now; these tests keep it working for when it returns. */
const flags = vi.hoisted(() => ({ websiteOrders: true }));
vi.mock("@/content/business", async (original) => ({
  ...(await original<typeof import("@/content/business")>()),
  get WEBSITE_ORDERS() {
    return flags.websiteOrders;
  },
}));

/** Saturday 26 December 2026, 5:00 PM in Lahore. */
const NOW = new Date("2026-12-26T12:00:00Z");
const TODAY = "2026-12-26";
const SEVEN = 19 * 60;

let burger = "";
let fries = "";

beforeEach(async () => {
  const dish = (name: string, price: number, over = {}) => ({ name, slug: name.toLowerCase(), sku: name.toUpperCase(), price, effectivePrice: price, categoryId: new Types.ObjectId(), stock: 10, isActive: true, ...over });
  const [a, b] = await ProductModel.create([dish("Burger", 890), dish("Fries", 300, { salePrice: 250 })]);
  burger = String(a._id);
  fries = String(b._id);
});

const input = (over: Record<string, unknown> = {}) => ({
  key: randomUUID(),
  items: [{ id: burger, qty: 2 }, { id: fries, qty: 1 }],
  total: 2030,
  date: TODAY,
  time: SEVEN,
  name: "Ayesha Khan",
  phone: "0300 1234567",
  ...over,
});
const ordersAt = async (time: number, date = TODAY) => (await PickupSlotModel.findById(`${date}#${time}`).lean())?.orders ?? 0;
const failure = (p: Promise<unknown>) => p.then(() => null, (e) => e);

describe("pickup rules", () => {
  it("uses the date in Lahore, not UTC", () => {
    expect(restaurantNow(new Date("2026-12-26T20:30:00Z"))).toEqual({ date: "2026-12-27", minutes: 90 });
  });

  it("keeps the kitchen on the same working day until it closes at 1 AM", () => {
    expect(kitchenNow(new Date("2026-12-26T19:30:00Z"))).toEqual({ date: TODAY, minutes: 24 * 60 + 30 }); // 12:30 AM Sunday
    expect(kitchenNow(new Date("2026-12-26T20:00:00Z"))).toEqual({ date: "2026-12-27", minutes: 60 }); // 1:00 AM
  });

  it("offers a slot every 15 minutes from after opening to before closing", () => {
    const slots = slotsForDate(TODAY);
    expect(slots[0]).toBe(13 * 60 + 15);
    expect(slots.at(-1)).toBe(24 * 60 + 45);
  });

  it("respects preparation time, past days, the ordering window and slot boundaries", () => {
    expect(isPickable(TODAY, 17 * 60 + 15, NOW)).toBe(false);
    expect(isPickable(TODAY, 17 * 60 + 30, NOW)).toBe(true);
    expect(isPickable("2026-12-25", SEVEN, NOW)).toBe(false);
    expect(isPickable(pickupDates(NOW).at(-1)!, SEVEN, NOW)).toBe(true);
    expect(isPickable(addDays(TODAY, PICKUP_RULES.daysAhead), SEVEN, NOW)).toBe(false);
    expect(isPickable(TODAY, SEVEN + 10, NOW)).toBe(false);
  });

  it("names the calendar day a late pickup really falls on", () => {
    expect(formatTime(24 * 60 + 30)).toBe("12:30 AM");
    expect(formatPickup(TODAY, 24 * 60 + 30)).toBe("Sunday 27 December, 12:30 AM");
    expect(formatPickup(TODAY, SEVEN)).toBe("Saturday 26 December, 7:00 PM");
  });

  it("stores every way of writing a phone number the same", () => {
    for (const p of ["0300 1234567", "+92 300 1234567", "0092-300-1234567", "923001234567", "300 1234567"]) expect(normalizePhone(p)).toBe("03001234567");
  });

  it("stays open past midnight until closing", () => {
    expect(getOpenStatus(new Date("2026-12-26T19:30:00Z"))).toEqual({ open: true, detail: "Open until 1:00 AM" });
    expect(getOpenStatus(new Date("2026-12-26T20:00:00Z")).open).toBe(false);
    expect(getOpenStatus(new Date("2026-12-26T07:59:00Z"))).toEqual({ open: false, detail: "Closed, opens today at 1:00 PM" });
  });
});

describe("placing an order", () => {
  it("prices the order on the server, sale price included, and copies names and prices", async () => {
    const { order } = await createPickup(input(), NOW);
    expect(order).toMatchObject({ date: TODAY, time: SEVEN, total: 2030, status: "received", canCancel: true });
    expect(order.items).toEqual([
      { productId: burger, name: "Burger", price: 890, qty: 2 },
      { productId: fries, name: "Fries", price: 250, qty: 1 },
    ]);
    expect(order.reference).toMatch(/^TS-[A-Z2-9]{8}$/);
    expect(order).not.toHaveProperty("phone");
    await ProductModel.updateOne({ _id: burger }, { price: 5000 });
    expect((await lookupPickup({ reference: order.reference, phone: "03001234567" })).total).toBe(2030);
  });

  it("prices a dish with sizes by the size, and keeps sizes apart", async () => {
    const size = (name: string, price: number, over = {}) => ({ name, sku: `V-${name.toUpperCase()}`, options: [{ group: "Size", value: name }], price, stock: 5, isActive: true, ...over });
    const pizza = await ProductModel.create({ name: "Tikka Pizza", slug: "tikka", sku: "TIKKA", price: 550, effectivePrice: 550, categoryId: new Types.ObjectId(), stock: 15, isActive: true, variants: [size("Small", 550), size("Medium", 1150, { salePrice: 1000 }), size("Large", 1550, { stock: 0 })] });
    const id = String(pizza._id);
    const { order } = await createPickup(input({ items: [{ id, option: "V-SMALL", qty: 1 }, { id, option: "V-MEDIUM", qty: 2 }], total: 2550 }), NOW);
    expect(order.items.map((i) => [i.name, i.price, i.qty])).toEqual([["Tikka Pizza, Small", 550, 1], ["Tikka Pizza, Medium", 1000, 2]]);

    const refused = async (items: unknown[]) => failure(createPickup(input({ items, total: 550 }), NOW));
    expect(await refused([{ id, qty: 1 }])).toMatchObject({ details: { field: "items" } }); // no size
    expect(await refused([{ id, option: "V-LARGE", qty: 1 }])).toMatchObject({ details: { field: "items" } }); // sold out
    expect(await refused([{ id: burger, option: "V-SMALL", qty: 1 }])).toMatchObject({ details: { field: "items" } }); // no such choice
    expect(await refused([{ id, option: "V-SMALL", qty: 1 }, { id, option: "V-SMALL", qty: 1 }])).toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("refuses a total that doesn't match the menu", async () => {
    expect(await failure(createPickup(input({ total: 1 }), NOW))).toMatchObject({ code: "CONFLICT", details: { field: "items" } });
    expect(await PickupModel.countDocuments()).toBe(0);
    expect(await ordersAt(SEVEN)).toBe(0);
  });

  it.each([
    ["sold out", { stock: 0 }],
    ["hidden", { isActive: false }],
    ["archived", { isArchived: true }],
  ])("refuses a dish that is %s", async (_label, change) => {
    await ProductModel.updateOne({ _id: burger }, change);
    expect(await failure(createPickup(input(), NOW))).toMatchObject({ code: "CONFLICT", details: { field: "items" } });
    expect(await ordersAt(SEVEN)).toBe(0);
  });

  it("takes orders for after midnight, also after midnight", async () => {
    const late = 24 * 60 + 45;
    const { order } = await createPickup(input({ time: late }), NOW);
    expect(order.date).toBe(TODAY);
    await createPickup(input({ time: late }), new Date("2026-12-26T19:20:00Z")); // 12:20 AM Sunday
    expect(await ordersAt(late)).toBe(2);
  });

  it("never takes more orders than a slot holds when they arrive together", async () => {
    const tries = PICKUP_RULES.ordersPerSlot + 4;
    const results = await Promise.allSettled(Array.from({ length: tries }, () => createPickup(input(), NOW)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(PICKUP_RULES.ordersPerSlot);
    expect(await PickupModel.countDocuments()).toBe(PICKUP_RULES.ordersPerSlot);
    const slot = (await getPickupDays(NOW))[0].slots.find((s) => s.time === SEVEN);
    expect(slot?.available).toBe(false);
    expect(await failure(createPickup(input(), NOW))).toMatchObject({ details: { field: "time" } });
  });

  it("places one order for a double tap", async () => {
    const same = input();
    const [a, b] = await Promise.all([createPickup(same, NOW), createPickup(same, NOW)]);
    expect(a.order.reference).toBe(b.order.reference);
    expect([a.isNew, b.isNew].sort()).toEqual([false, true]);
    expect((await createPickup(same, NOW)).isNew).toBe(false);
    expect(await PickupModel.countDocuments()).toBe(1);
    expect(await ordersAt(SEVEN)).toBe(1);
  });

  it("doesn't hand an order to someone who only knows its key", async () => {
    const mine = input();
    await createPickup(mine, NOW);
    expect(await failure(createPickup({ ...mine, phone: "03009999999" }, NOW))).toBeTruthy();
    expect(await ordersAt(SEVEN)).toBe(1);
  });

  it.each([
    ["an empty order", { items: [] }, "items"],
    ["a bad phone", { phone: "12345" }, "phone"],
    ["no name", { name: " " }, "name"],
    ["a time that has gone", { time: 13 * 60 + 15 }, "time"],
  ])("rejects %s", async (_label, over, field) => {
    const error = await failure(createPickup(input(over), NOW));
    expect(error?.details?.fieldErrors?.[field]?.[0]).toBeTruthy();
    expect(await PickupModel.countDocuments()).toBe(0);
  });

  it("rejects negative, fractional, repeated and oversized quantities", async () => {
    for (const items of [[{ id: burger, qty: -1 }], [{ id: burger, qty: 1.5 }], [{ id: burger, qty: 21 }], [{ id: burger, qty: 1 }, { id: burger, qty: 1 }]]) {
      expect(await failure(createPickup(input({ items }), NOW))).toMatchObject({ code: "VALIDATION_ERROR" });
    }
  });
});

describe("a customer's own order", () => {
  it("needs both the order number and the phone", async () => {
    const { order } = await createPickup(input(), NOW);
    expect(await lookupPickup({ reference: order.reference.toLowerCase(), phone: "+923001234567" })).toEqual(order);
    expect(await failure(lookupPickup({ reference: order.reference, phone: "03009999999" }))).toMatchObject({ status: 404 });
  });

  it("frees the slot once when cancelled", async () => {
    const { order } = await createPickup(input(), NOW);
    await createPickup(input(), NOW);
    const own = { reference: order.reference, phone: "03001234567" };
    const results = await Promise.allSettled([cancelOwnPickup(own), cancelOwnPickup(own)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await ordersAt(SEVEN)).toBe(1);
  });

  it("can't be cancelled once the kitchen has started", async () => {
    const { order, record } = await createPickup(input(), NOW);
    await setPickupStatus(record.id, { status: "preparing" });
    expect(await failure(cancelOwnPickup({ reference: order.reference, phone: "03001234567" }))).toMatchObject({ code: "INVALID_TRANSITION" });
  });
});

describe("staff", () => {
  it("moves an order to the counter and refuses impossible steps", async () => {
    const { record } = await createPickup(input(), NOW);
    expect(await failure(setPickupStatus(record.id, { status: "collected" }))).toMatchObject({ code: "INVALID_TRANSITION" });
    for (const status of ["preparing", "ready", "collected"]) expect((await setPickupStatus(record.id, { status })).status).toBe(status);
    expect(await failure(setPickupStatus(record.id, { status: "cancelled" }))).toMatchObject({ code: "INVALID_TRANSITION" });
  });

  it("lists by day and sums up today without cancelled orders", async () => {
    await createPickup(input(), NOW);
    await createPickup(input({ date: "2026-12-27" }), NOW);
    const { record } = await createPickup(input(), NOW);
    await setPickupStatus(record.id, { status: "cancelled" });
    expect(await listPickups({ date: "2026-12-27" }, NOW)).toHaveLength(1);
    const overview = await getPickupsOverview(NOW);
    expect(overview).toMatchObject({ waiting: 2, ordersToday: 1, salesToday: 2030 });
    expect(overview.open).toHaveLength(2);
  });

  it("escapes what customers type in the alert email", async () => {
    const { record } = await createPickup(input({ notes: "No <b>onion</b> & extra sauce" }), NOW);
    expect(staffOrderEmail(record).html).not.toContain("<b>onion</b>");
  });
});

describe("orders staff add", () => {
  const staff = (over: Record<string, unknown> = {}) => ({ key: randomUUID(), items: [{ id: burger, qty: 2 }, { id: fries, qty: 1 }], total: 2030, source: "counter", ...over });

  it("takes a walk-in with no name or phone, for now, and counts it as a sale", async () => {
    const { record } = await createStaffPickup(staff(), "Owner", NOW);
    expect(record).toMatchObject({ date: TODAY, time: 17 * 60, name: "Walk-in customer", phone: "", source: "counter", createdBy: "Owner", total: 2030, status: "received" });
    expect(await getPickupsOverview(NOW)).toMatchObject({ waiting: 1, ordersToday: 1, salesToday: 2030 });
  });

  it("can fill a busy time, takes its place there and gives it back when cancelled", async () => {
    for (let i = 0; i < PICKUP_RULES.ordersPerSlot; i++) await createPickup(input(), NOW);
    const { record } = await createStaffPickup(staff({ source: "whatsapp", phone: "0300 1234567", slot: { date: TODAY, time: SEVEN } }), "Owner", NOW);
    expect(record.phone).toBe("03001234567");
    expect(await ordersAt(SEVEN)).toBe(PICKUP_RULES.ordersPerSlot + 1);
    await setPickupStatus(record.id, { status: "cancelled" });
    expect(await ordersAt(SEVEN)).toBe(PICKUP_RULES.ordersPerSlot);
  });

  it("allows bigger orders than the website, prices them itself and adds one for a double click", async () => {
    const same = staff({ items: [{ id: burger, qty: 60 }], total: 53400 });
    const both = await Promise.all([createStaffPickup(same, "Owner", NOW), createStaffPickup(same, "Owner", NOW)]);
    expect(both[0].record.reference).toBe(both[1].record.reference);
    expect(await PickupModel.countDocuments()).toBe(1);
    expect(await failure(createStaffPickup(staff({ total: 1 }), "Owner", NOW))).toMatchObject({ code: "CONFLICT" });
  });

  it.each([
    ["the website as source", { source: "website" }],
    ["a time the kitchen is closed", { slot: { date: TODAY, time: 9 * 60 } }],
    ["a bad phone", { phone: "123" }],
    ["no dishes", { items: [], total: 0 }],
  ])("refuses %s", async (_label, over) => {
    expect(await failure(createStaffPickup(staff(over), "Owner", NOW))).toMatchObject({ code: "VALIDATION_ERROR" });
    expect(await PickupModel.countDocuments()).toBe(0);
  });
});

describe("search and WhatsApp message", () => {
  const dish = (name: string, over = {}) => ({ name, description: "", section: "burgers", options: [] as { sku: string; name: string; price: number; soldOut: boolean }[], ...over });
  const all = [dish("Kids Masti", { description: "Chicken patty burger or 4 nuggets" }), dish("Shami Burger"), dish("Zinger Burger"), dish("Zinger Combo", { section: "deals" }), dish("Tikka Pizza", { section: "regular-pizza", options: [{ sku: "S", name: "Small", price: 1, soldOut: false }] })];
  const names = (q: string) => searchDishes(all, q).map((d) => d.name);

  it("finds dishes by name, section, description and size, best first", () => {
    expect(names("zing")).toEqual(["Zinger Burger", "Zinger Combo"]);
    expect(names("BURGER zinger")).toEqual(["Zinger Burger"]);
    expect(names("small pizza")).toEqual(["Tikka Pizza"]);
    expect(names("nugget")).toEqual(["Kids Masti"]);
    expect(names("ham")).toEqual([]);
    expect(names("  ")).toEqual([]);
  });

  it("writes out every dish with quantity and price, and the total", () => {
    const text = whatsappOrderMessage({ items: [{ name: "Zinger Burger", price: 400, qty: 2 }, { name: "Fish and Chips", price: 1100, qty: 1 }], total: 1900, slot: { date: TODAY, time: SEVEN }, name: "Ayesha", notes: "No onion" });
    expect(text.replace(/\u00a0/g, " ").split("\n")).toEqual(["Hi The Shack, I'd like to order:", "", "2 x Zinger Burger (Rs 400 each): Rs 800", "1 x Fish and Chips: Rs 1,100", "", "Items: 3", "*Total: Rs 1,900*", "", "Collect: Saturday 26 December, 7:00 PM", "Name: Ayesha", "Note: No onion"]);
  });
});

describe("orders API", () => {
  const HEADERS = { "content-type": "application/json", origin: "http://localhost:3000", host: "localhost:3000" };
  const post = (path: string, body: unknown, method = "POST", extra = {}) =>
    new Request(`http://localhost:3000/api/v1${path}`, { method, headers: { ...HEADERS, ...extra }, body: JSON.stringify(body) });
  const tomorrow = () => addDays(kitchenNow().date, 1);

  it("orders, looks up and updates end to end; admin routes need a session", async () => {
    const days = (await (await slotsGET(new Request("http://localhost:3000/api/v1/pickups/slots"))).json()).data;
    expect(days.find((d: { date: string }) => d.date === tomorrow()).slots.length).toBeGreaterThan(10);

    const created = await orderPOST(post("/pickups", input({ date: tomorrow() })));
    expect(created.status).toBe(201);
    const { data } = await created.json();
    expect(Object.keys(data).sort()).toEqual(["canCancel", "date", "items", "name", "reference", "status", "time", "total"]);

    expect((await adminGET(new Request("http://localhost:3000/api/v1/admin/pickups"))).status).toBe(401);
    const id = String((await PickupModel.findOne().lean())!._id);
    const params = { params: Promise.resolve({ id }) };
    expect((await adminPATCH(post(`/admin/pickups/${id}`, { status: "preparing" }, "PATCH"), params)).status).toBe(401);

    await AdminUserModel.create({ name: "Owner", email: "owner@example.com", passwordHash: await hashPassword("correct horse battery"), role: "owner" });
    const login = await loginPOST(post("/auth/login", { email: "owner@example.com", password: "correct horse battery" }));
    const cookie = (login.headers.get("set-cookie") ?? "").split(";")[0];
    expect((await adminPATCH(post(`/admin/pickups/${id}`, { status: "preparing" }, "PATCH", { cookie }), params)).status).toBe(200);

    const own = { key: randomUUID(), items: [{ id: burger, qty: 1 }], total: 890, source: "phone" };
    expect((await adminPOST(post("/admin/pickups", own))).status).toBe(401);
    const added = await adminPOST(post("/admin/pickups", own, "POST", { cookie }));
    expect(added.status).toBe(201);
    expect((await added.json()).data).toMatchObject({ source: "phone", createdBy: "Owner" });

    const found = await lookupPOST(post("/pickups/lookup", { reference: data.reference, phone: "03001234567" }));
    expect((await found.json()).data.status).toBe("preparing");
  });

  it("refuses website orders while they are switched off", async () => {
    flags.websiteOrders = false;
    try {
      expect((await orderPOST(post("/pickups", input({ date: tomorrow() })))).status).toBe(403);
      expect(await PickupModel.countDocuments()).toBe(0);
    } finally {
      flags.websiteOrders = true;
    }
  });

  it("still takes the order when the alert email fails", async () => {
    vi.stubEnv("ORDER_NOTIFICATION_EMAIL", "staff@example.com");
    vi.stubEnv("SMTP_HOST", "127.0.0.1");
    vi.stubEnv("SMTP_PORT", "1");
    vi.stubEnv("EMAIL_FROM", "shack@example.com");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect((await orderPOST(post("/pickups", input({ date: tomorrow() })))).status).toBe(201);
      expect(log).toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
      log.mockRestore();
    }
  });
});

describe("menu", () => {
  it("has unique slugs and SKUs and eleven homepage favourites", () => {
    const dishes = MENU.flatMap((s) => s.dishes);
    expect(new Set(dishes.map((d) => d.slug)).size).toBe(dishes.length);
    expect(new Set(dishes.map((d) => d.sku)).size).toBe(dishes.length);
    expect(dishes.filter((d) => d.featured)).toHaveLength(11);
  });

  it("has a picture for every dish", () => {
    const missing = MENU.flatMap((x) => x.dishes).filter((d) => {
      const photo = dishPhoto({ slug: d.slug, images: [] });
      return !photo || !existsSync(`public${photo}`);
    });
    expect(missing.map((d) => d.name)).toEqual([]);
  });

  it("matches the printed menu on a few prices", () => {
    const dish = (slug: string) => MENU.flatMap((s) => s.dishes).find((d) => d.slug === slug);
    expect(MENU.find((s) => s.slug === "deals")?.dishes).toHaveLength(12);
    expect(dish("zinger-burger")?.price).toBe(400);
    expect(dish("fish-and-chips")?.price).toBe(1100);
    expect(dish("tikka-pizza")?.choices?.values.map((v) => v.price)).toEqual([550, 1150, 1550]);
    expect(dish("arabian-nuggets")?.choices?.values.map((v) => v.price)).toEqual([550, 900]);
  });

  it("writes one WhatsApp message for the whole order", () => {
    const url = new URL(whatsappLink(DEFAULT_STORE_INFO, menuOrderMessage([{ name: "Fire Dunk Burger", qty: 2 }])));
    expect(url.href.startsWith("https://wa.me/923116666926?")).toBe(true);
    expect(url.searchParams.get("text")).toBe("Hi The Shack, I'd like to order:\n2 x Fire Dunk Burger");
  });
});
