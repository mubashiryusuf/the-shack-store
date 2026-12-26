import { describe, expect, it } from "vitest";
import { listCustomers } from "@/modules/customers/customer.service";
import { getDashboardStats, lastNDates } from "@/modules/dashboard/dashboard.service";
import { OrderModel } from "@/modules/orders/order.model";
import { placeOrder, updateOrderStatus, updatePaymentStatus } from "@/modules/orders/order.service";
import { updateSettings } from "@/modules/settings/settings.service";
import { checkoutInput, makeCategory, makeProduct } from "./helpers";

async function idOf(orderNumber: string) {
  const doc = await OrderModel.findOne({ orderNumber }).lean();
  return String(doc?._id);
}

describe("dashboard", () => {
  it("computes revenue per the revenue definition and status counts", async () => {
    await updateSettings({ deliveryFee: 0, freeDeliveryThreshold: null });
    const category = await makeCategory();
    const p = await makeProduct(category.id, { price: 1000, stock: 100 });
    const place = async (phone = "03001234567") =>
      idOf((await placeOrder(await checkoutInput([{ productId: p.id, quantity: 1 }], { phone }))).order.orderNumber);

    const delivered = await place(); // counts (delivered)
    await updateOrderStatus(delivered, { orderStatus: "confirmed" });
    await updateOrderStatus(delivered, { orderStatus: "shipped" });
    await updateOrderStatus(delivered, { orderStatus: "delivered" });

    const paid = await place(); // counts (paid, not yet delivered)
    await updatePaymentStatus(paid, { paymentStatus: "paid" });

    const pending = await place(); // does not count
    void pending;

    const cancelledPaid = await place(); // paid but cancelled → excluded
    await updatePaymentStatus(cancelledPaid, { paymentStatus: "paid" });
    await updateOrderStatus(cancelledPaid, { orderStatus: "cancelled" });

    const refunded = await place("03119998888"); // delivered but refunded → excluded
    await updateOrderStatus(refunded, { orderStatus: "confirmed" });
    await updateOrderStatus(refunded, { orderStatus: "shipped" });
    await updateOrderStatus(refunded, { orderStatus: "delivered" });
    await updatePaymentStatus(refunded, { paymentStatus: "paid" }); // refunds only follow a payment
    await updatePaymentStatus(refunded, { paymentStatus: "refunded" });

    const stats = await getDashboardStats();
    expect(stats.revenue).toBe(2000);
    expect(stats.totalOrders).toBe(5);
    expect(stats.ordersByStatus).toMatchObject({ pending: 2, confirmed: 0, delivered: 2, cancelled: 1, returned: 0 });
    expect(stats.recentOrders).toHaveLength(5);
    expect(stats.salesByDay).toHaveLength(30);
    const today = stats.salesByDay[stats.salesByDay.length - 1];
    expect(today).toEqual({ date: lastNDates(1)[0], revenue: 2000, orders: 5 });
    expect(stats.totalProducts).toBe(1);
    expect(stats.activeProducts).toBe(1);

    const customers = await listCustomers({});
    expect(customers.total).toBe(2);
    const main = customers.items.find((c) => c.phone === "03001234567");
    expect(main).toMatchObject({ orderCount: 4, totalSpent: 2000, name: "Test Customer" });
    expect((await listCustomers({ search: "0311" })).items.map((c) => c.phone)).toEqual(["03119998888"]);
  });

  it("lists low-stock, non-archived products", async () => {
    const category = await makeCategory();
    const low = await makeProduct(category.id, { stock: 2 });
    await makeProduct(category.id, { stock: 50 });
    const archivedLow = await makeProduct(category.id, { stock: 0 });
    const { setProductStatus } = await import("@/modules/products/product.service");
    await setProductStatus(archivedLow.id, { isArchived: true });
    const stats = await getDashboardStats();
    expect(stats.lowStockProducts.map((p) => p.id)).toEqual([low.id]);
    expect(stats.totalProducts).toBe(2);
  });

  it("buckets sales by Asia/Karachi date", () => {
    // 2026-01-01 21:00 UTC is 2026-01-02 02:00 in Karachi.
    expect(lastNDates(2, new Date("2026-01-01T21:00:00Z"))).toEqual(["2026-01-01", "2026-01-02"]);
  });
});
