import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { beforeEach, describe, expect, it } from "vitest";
import { addExpense, closeDay, deleteExpense, getCashDay, setOpening } from "@/modules/cash/cash.service";
import { PickupModel } from "@/modules/pickups/pickup.model";
import { tradingNow } from "@/modules/pickups/pickup.rules";
import { createStaffPickup, getPickupsOverview, listPickups, setPickupStatus, takePayment } from "@/modules/pickups/pickup.service";
import { ProductModel } from "@/modules/products/product.model";
import { createPromo, switchPromo } from "@/modules/promos/promo.service";
import { csvCell, exportOrders, getReport, reportRange } from "@/modules/reports/report.service";
import { archiveStockItem, createStockItem, getRecipes, listMoves, listStock, moveStock, saveRecipe, undoPurchase } from "@/modules/stock/stock.service";
import { GET as exportGET } from "@/app/api/v1/admin/reports/export/route";
import { POST as expensePOST } from "@/app/api/v1/admin/expenses/route";
import { POST as payPOST } from "@/app/api/v1/admin/pickups/[id]/payment/route";
import { POST as stockPOST } from "@/app/api/v1/admin/stock/route";

/** Saturday 26 December 2026, 5:00 PM in Lahore. */
const NOW = new Date("2026-12-26T12:00:00Z");
const TODAY = "2026-12-26";
let burger = "";
let pizza = "";

beforeEach(async () => {
  const base = { categoryId: new Types.ObjectId(), stock: 1000, isActive: true };
  const [a, b] = await ProductModel.create([
    { ...base, name: "Zinger", slug: "zinger", sku: "Z", price: 400, effectivePrice: 400 },
    { ...base, name: "Pizza", slug: "pizza", sku: "P", price: 550, effectivePrice: 550, variants: ["S", "L"].map((s, i) => ({ name: s, sku: `P-${s}`, options: [], price: 550 + i * 1000, costPrice: 200, stock: 1000, isActive: true })) },
  ]);
  burger = String(a._id);
  pizza = String(b._id);
});

const sale = async (over: Record<string, unknown> = {}, now = NOW) =>
  (await createStaffPickup({ key: randomUUID(), items: [{ id: burger, qty: 2 }], total: 800, source: "counter", payment: { method: "cash" }, ...over }, "Owner", now)).record;
const failure = (p: Promise<unknown>) => p.then(() => null, (e) => e);
const fieldOf = async (p: Promise<unknown>) => Object.keys((await failure(p))?.details?.fieldErrors ?? {});
const qtyOf = async (name: string) => (await listStock()).find((i) => i.name === name)?.qty;

describe("trading day", () => {
  it("lasts until 6 AM, so late cash and closing stay on the same day", () => {
    expect(tradingNow(new Date("2026-12-26T20:30:00Z"))).toEqual({ date: TODAY, minutes: 25 * 60 + 30 }); // 1:30 AM Sunday
    expect(tradingNow(new Date("2026-12-27T01:00:00Z"))).toEqual({ date: "2026-12-27", minutes: 360 });
  });
});

describe("payment", () => {
  it("records cash with the change, and other methods without", async () => {
    expect(await sale({ payment: { method: "cash", received: 1000 } })).toMatchObject({ paid: true, payMethod: "cash", cashReceived: 1000, total: 800 });
    expect(await sale({ payment: { method: "jazzcash", received: 5 } })).toMatchObject({ paid: true, payMethod: "jazzcash", cashReceived: null });
    expect(await fieldOf(sale({ payment: { method: "cash", received: 700 } }))).toEqual(["received"]);
  });

  it("lets a customer pay later, from any day", async () => {
    const order = await sale({ payment: null }, new Date("2026-12-24T12:00:00Z"));
    expect(order.paid).toBe(false);
    expect((await getPickupsOverview(NOW)).unpaid).toEqual({ count: 1, total: 800 });
    expect(await listPickups({ unpaid: "1" }, NOW)).toHaveLength(1);
    expect(await takePayment(order.id, { method: "easypaisa" }, NOW)).toMatchObject({ paid: true, payMethod: "easypaisa" });
    expect((await getPickupsOverview(NOW)).unpaid.count).toBe(0);
    // Correcting the method keeps the day the money came in.
    await takePayment(order.id, { method: "cash" }, new Date("2026-12-28T12:00:00Z"));
    expect(await PickupModel.findById(order.id).lean()).toMatchObject({ payMethod: "cash", paidDate: TODAY });
  });

  it("can't take money for a cancelled order", async () => {
    const order = await sale({ payment: null });
    await setPickupStatus(order.id, { status: "cancelled" });
    expect(await failure(takePayment(order.id, { method: "cash" }, NOW))).toMatchObject({ code: "INVALID_TRANSITION" });
  });

  it("treats older collected orders, without a payment, as paid", async () => {
    const order = await sale();
    await PickupModel.collection.updateOne({ _id: new Types.ObjectId(order.id) }, { $unset: { paid: "", payMethod: "", type: "", discount: "", subtotal: "" }, $set: { status: "collected" } });
    expect((await listPickups({}, NOW))[0]).toMatchObject({ paid: true, payMethod: "", type: "takeaway", subtotal: 800, discount: 0 });
    expect((await getPickupsOverview(NOW)).unpaid.count).toBe(0);
    expect((await getReport(TODAY, TODAY)).byMethod).toEqual([{ method: "", total: 800 }]);
  });
});

describe("delivery", () => {
  it("needs a phone and an address, and goes out before it is delivered", async () => {
    expect((await fieldOf(sale({ type: "delivery" }))).sort()).toEqual(["address", "phone"]);
    const order = await sale({ type: "delivery", phone: "0300 1234567", address: "House 5, Park View" });
    expect(order).toMatchObject({ type: "delivery", address: "House 5, Park View", total: 800 });
    for (const status of ["preparing", "ready"]) await setPickupStatus(order.id, { status });
    expect(await failure(setPickupStatus(order.id, { status: "collected" }))).toMatchObject({ code: "INVALID_TRANSITION" });
    for (const status of ["on_the_way", "collected"]) await setPickupStatus(order.id, { status });
  });

  it("drops an address typed for a takeaway", async () => {
    expect((await sale({ address: "Somewhere" })).address).toBe("");
  });
});

describe("discounts", () => {
  it("takes a percentage or an amount off the bill and checks the total", async () => {
    expect(await sale({ discount: { kind: "percent", value: 10 }, total: 720 })).toMatchObject({ subtotal: 800, discount: 80, discountLabel: "10% off", total: 720 });
    expect(await sale({ discount: { kind: "amount", value: 50 }, total: 750 })).toMatchObject({ discount: 50, total: 750 });
    expect(await failure(sale({ discount: { kind: "percent", value: 10 }, total: 800 }))).toMatchObject({ code: "CONFLICT" });
    expect(await fieldOf(sale({ discount: { kind: "amount", value: 900 }, total: 0 }))).toEqual(["discount"]);
    expect(await fieldOf(sale({ discount: { kind: "percent", value: 101 }, total: 0 }))).toEqual(["discount"]);
  });

  it("accepts a promo code only while it runs and the bill is big enough", async () => {
    const promo = await createPromo({ code: "shack10", kind: "percent", value: 10, minOrder: 500, from: "2026-12-20", to: TODAY });
    expect(await sale({ promoCode: "SHACK10", total: 720 })).toMatchObject({ discountLabel: "SHACK10", discount: 80 });
    expect(await fieldOf(sale({ promoCode: "SHACK10", total: 360, items: [{ id: burger, qty: 1 }] }))).toEqual(["promoCode"]);
    expect(await fieldOf(sale({ promoCode: "SHACK10", total: 720 }, new Date("2026-12-27T12:00:00Z")))).toEqual(["promoCode"]);
    expect(await fieldOf(sale({ promoCode: "NOPE", total: 720 }))).toEqual(["promoCode"]);
    expect(await fieldOf(sale({ promoCode: "SHACK10", discount: { kind: "amount", value: 5 }, total: 720 }))).toEqual(["discount"]);
    await switchPromo(promo.id, { isActive: false });
    expect(await fieldOf(sale({ promoCode: "SHACK10", total: 720 }))).toEqual(["promoCode"]);
    expect(await fieldOf(createPromo({ code: "SHACK10", kind: "amount", value: 5 }))).toEqual(["code"]);
  });
});

describe("stock", () => {
  const setup = async () => {
    const bun = await createStockItem({ name: "Bun", unit: "piece", qty: 10, lowAt: 4 }, NOW);
    const cheese = await createStockItem({ name: "Cheese", unit: "kg", qty: 1 }, NOW);
    await saveRecipe({ keys: [burger], lines: [{ itemId: bun.id, qty: 1 }, { itemId: cheese.id, qty: 0.05 }] });
    await saveRecipe({ keys: [`${pizza}:P-L`], lines: [{ itemId: cheese.id, qty: 0.2 }] });
    return { bun, cheese };
  };

  it("goes down with a sale, by size, and comes back once when cancelled", async () => {
    await setup();
    const order = await sale({ items: [{ id: burger, qty: 2 }, { id: pizza, option: "P-L", qty: 1 }, { id: pizza, option: "P-S", qty: 1 }], total: 2900 });
    expect([await qtyOf("Bun"), await qtyOf("Cheese")]).toEqual([8, 0.7]);
    await Promise.allSettled([setPickupStatus(order.id, { status: "cancelled" }), setPickupStatus(order.id, { status: "cancelled" })]);
    expect([await qtyOf("Bun"), await qtyOf("Cheese")]).toEqual([10, 1]);
  });

  it("is taken once for a double click, and gives back what was used even if the recipe has changed", async () => {
    const { bun } = await setup();
    const same = { key: randomUUID() };
    const [order] = await Promise.all([sale(same), sale(same)]);
    expect(await qtyOf("Bun")).toBe(8);
    await saveRecipe({ keys: [burger], lines: [{ itemId: bun.id, qty: 5 }] });
    await setPickupStatus(order.id, { status: "cancelled" });
    expect(await qtyOf("Bun")).toBe(10);
  });

  it("never holds up a sale, and shows the shortfall", async () => {
    await setup();
    await sale({ items: [{ id: burger, qty: 12 }], total: 4800 });
    expect(await qtyOf("Bun")).toBe(-2);
  });

  it("buys, throws away, counts and undoes a purchase", async () => {
    const { bun } = await setup();
    expect(await moveStock(bun.id, { type: "purchase", qty: 20, cost: 600, supplier: "Bakery" }, NOW)).toMatchObject({ qty: 30, unitCost: 30 });
    expect((await moveStock(bun.id, { type: "waste", qty: 3 }, NOW)).qty).toBe(27);
    expect((await moveStock(bun.id, { type: "count", qty: 25 }, NOW)).qty).toBe(25);
    const moves = await listMoves(bun.id);
    expect(moves.map((m) => [m.type, m.qty])).toEqual([["count", -2], ["waste", -3], ["purchase", 20], ["count", 10]]);
    await undoPurchase(moves[2].id);
    expect((await listStock()).find((i) => i.name === "Bun")).toMatchObject({ qty: 5, unitCost: null });
    expect(await failure(undoPurchase(moves[2].id))).toMatchObject({ code: "NOT_FOUND" });
    expect(await fieldOf(moveStock(bun.id, { type: "purchase", qty: 1, cost: 1, date: "2026-12-27" }, NOW))).toEqual(["date"]);
    expect(await fieldOf(moveStock(bun.id, { type: "waste", qty: 0 }, NOW))).toEqual(["qty"]);
  });

  it("refuses the same name twice and leaves recipes tidy when an item goes", async () => {
    const { bun } = await setup();
    expect(await fieldOf(createStockItem({ name: "bun", unit: "piece" }))).toEqual(["name"]);
    await archiveStockItem(bun.id);
    expect((await getRecipes())[burger]).toHaveLength(1);
    await sale();
    expect(await qtyOf("Cheese")).toBe(0.9);
  });
});

describe("cash drawer", () => {
  it("expects opening + cash sales - cash refunds - what was paid out of it", async () => {
    await sale();
    await sale({ payment: { method: "card" } });
    await sale({ payment: null });
    await addExpense({ date: TODAY, category: "gas", amount: 100, fromDrawer: true }, NOW);
    const rent = await addExpense({ date: TODAY, category: "rent", amount: 9000 }, NOW);
    const bun = await createStockItem({ name: "Bun", unit: "piece" }, NOW);
    await moveStock(bun.id, { type: "purchase", qty: 10, cost: 200, fromDrawer: true }, NOW);
    expect(await fieldOf(closeDay({ date: TODAY, counted: 500 }, NOW))).toEqual(["opening"]);
    await setOpening({ date: TODAY, opening: 1000 }, NOW);
    expect(await getCashDay(TODAY)).toMatchObject({ opening: 1000, sales: 800, expenses: 100, purchases: 200, expected: 1500, closed: null });
    expect((await closeDay({ date: TODAY, counted: 1450 }, NOW)).closed).toMatchObject({ counted: 1450, expected: 1500 });
    await deleteExpense(rent.id);
    expect(await fieldOf(setOpening({ date: "2026-12-27", opening: 1 }, NOW))).toEqual(["date"]);
  });

  it("gives cash back on the day of the cancellation, not the day of the sale", async () => {
    const order = await sale();
    await setPickupStatus(order.id, { status: "cancelled" });
    const back = tradingNow().date;
    expect((await getCashDay(TODAY)).sales).toBe(800);
    expect((await getCashDay(back)).refunds).toBe(800);
  });
});

describe("reports", () => {
  it("adds up sales, discounts, costs, expenses and profit", async () => {
    await ProductModel.updateOne({ _id: burger }, { costPrice: 150 });
    await sale({ discount: { kind: "amount", value: 100 }, total: 700 });
    await sale({ type: "delivery", phone: "03001234567", address: "House 5", items: [{ id: pizza, option: "P-S", qty: 1 }], total: 550, payment: null });
    const gone = await sale();
    await setPickupStatus(gone.id, { status: "cancelled" });
    await addExpense({ date: TODAY, category: "gas", amount: 50 }, NOW);
    expect(await getReport("2026-12-25", TODAY)).toMatchObject({
      sales: 1250, orders: 2, cancelled: 1, discounts: 100, dishCost: 500, uncosted: 0, expenses: 50, profit: 700,
      byMethod: [{ method: "cash", total: 700 }, { method: "unpaid", total: 550 }],
      byType: [{ type: "takeaway", orders: 1, total: 700 }, { type: "delivery", orders: 1, total: 550 }],
      topDishes: [{ name: "Zinger", qty: 2, total: 800 }, { name: "Pizza, S", qty: 1, total: 550 }],
      days: [{ date: "2026-12-25", sales: 0, orders: 0 }, { date: TODAY, sales: 1250, orders: 2 }],
    });
  });

  it("works a dish's cost out from its stock when none is set, and counts dishes without one", async () => {
    await sale();
    expect((await getReport(TODAY, TODAY)).uncosted).toBe(2);
    const bun = await createStockItem({ name: "Bun", unit: "piece" }, NOW);
    await moveStock(bun.id, { type: "purchase", qty: 10, cost: 300 }, NOW);
    await saveRecipe({ keys: [burger], lines: [{ itemId: bun.id, qty: 2 }] });
    await sale();
    expect(await getReport(TODAY, TODAY)).toMatchObject({ uncosted: 2, dishCost: 120, purchases: 300 });
  });

  it("makes any dates from the address bar safe", () => {
    expect(reportRange({}, NOW)).toEqual({ from: TODAY, to: TODAY });
    expect(reportRange({ from: "2026-12-26", to: "2026-12-01" }, NOW)).toEqual({ from: "2026-12-01", to: "2026-12-26" });
    expect(reportRange({ from: "nonsense", to: ["x"] }, NOW)).toEqual({ from: TODAY, to: TODAY });
    expect(reportRange({ from: "2000-01-01" }, NOW).to).toBe("2000-12-31");
  });

  it("exports for Excel without letting text run as a formula", async () => {
    expect(csvCell("=1+1")).toBe(`"'=1+1"`);
    expect(csvCell('a "b"')).toBe('"a ""b"""');
    await sale({ name: "=HYPERLINK(1)", phone: "03001234567" });
    const csv = await exportOrders(TODAY, TODAY);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain(`"'=HYPERLINK(1)","0300 1234567"`);
  });
});

describe("API", () => {
  it("needs a session everywhere", async () => {
    const req = (method: string) => new Request("http://localhost:3000/api/v1/admin/x", { method, headers: { origin: "http://localhost:3000", host: "localhost:3000", "content-type": "application/json" }, body: method === "GET" ? undefined : "{}" });
    const params = { params: Promise.resolve({ id: burger }) };
    const all = await Promise.all([exportGET(req("GET")), expensePOST(req("POST")), stockPOST(req("POST")), payPOST(req("POST"), params)]);
    expect(all.map((r) => r.status)).toEqual([401, 401, 401, 401]);
  });
});
