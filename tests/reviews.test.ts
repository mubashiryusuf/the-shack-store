import { describe, expect, it } from "vitest";
import { isAppError } from "@/lib/errors";
import { OrderModel } from "@/modules/orders/order.model";
import { placeOrder, updateOrderStatus } from "@/modules/orders/order.service";
import {
  deleteReview,
  getProductReviews,
  listAdminReviews,
  listHomepageReviews,
  lookupReviewOrder,
  submitReviews,
  updateReview,
} from "@/modules/reviews/review.service";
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

async function shippedOrder() {
  const category = await makeCategory();
  const a = await makeProduct(category.id, { name: "Pizza Deal" });
  const b = await makeProduct(category.id, { name: "Loaded Fries" });
  const { order } = await placeOrder(
    await checkoutInput(
      [
        { productId: a.id, quantity: 1 },
        { productId: b.id, quantity: 2 },
      ],
      { phone: "0300 1234567", customerName: "Ayesha Khan" },
    ),
  );
  const id = String((await OrderModel.findOne({ orderNumber: order.orderNumber }).lean())!._id);
  return { orderNumber: order.orderNumber, id, a, b };
}

const creds = (orderNumber: string, phone = "03001234567") => ({ orderNumber, phone });

describe("reviews", () => {
  it("only opens once the order has shipped, and needs the checkout phone", async () => {
    const { orderNumber, id } = await shippedOrder();
    expect(await codeOf(lookupReviewOrder(creds(orderNumber)))).toBe("FORBIDDEN"); // still pending

    await updateOrderStatus(id, { orderStatus: "confirmed" });
    await updateOrderStatus(id, { orderStatus: "shipped" });
    expect(await codeOf(lookupReviewOrder(creds(orderNumber, "03009999999")))).toBe("NOT_FOUND");

    const found = await lookupReviewOrder(creds(orderNumber, "+92 300 1234567"));
    expect(found.firstName).toBe("Ayesha");
    expect(found.items.map((i) => i.name).sort()).toEqual(["Loaded Fries", "Pizza Deal"]);
    expect(found.items.every((i) => !i.reviewed)).toBe(true);
  });

  it("saves reviews as pending, one per product per order, and shows them only after approval", async () => {
    const { orderNumber, id, a, b } = await shippedOrder();
    await updateOrderStatus(id, { orderStatus: "confirmed" });
    await updateOrderStatus(id, { orderStatus: "shipped" });

    const res = await submitReviews({
      ...creds(orderNumber),
      name: "Ayesha",
      city: "Lahore",
      reviews: [
        { productId: a.id, rating: 5, body: "Beautiful finish, see https://spam.example now" },
        { productId: b.id, rating: 4, body: "Good quality and quick delivery." },
      ],
    });
    expect(res.submitted).toBe(2);

    // Pending reviews are not public.
    expect((await getProductReviews(a.id)).summary.count).toBe(0);
    expect((await lookupReviewOrder(creds(orderNumber))).items.every((i) => i.reviewed)).toBe(true);

    // A second submit for the same order is refused.
    expect(
      await codeOf(submitReviews({ ...creds(orderNumber), name: "Ayesha", reviews: [{ productId: a.id, rating: 1, body: "Trying again here" }] })),
    ).toBe("CONFLICT");

    const pending = await listAdminReviews({ status: "pending" });
    expect(pending.total).toBe(2);
    expect(pending.counts).toEqual({ pending: 2, approved: 0, rejected: 0 });
    const reviewA = pending.items.find((r) => r.productId === a.id)!;
    expect(reviewA.body).not.toContain("spam.example");

    // Approving puts it on the product page and, at 4–5 stars, on the homepage.
    expect((await updateReview(reviewA.id, { status: "approved" })).status).toBe("approved");
    const shown = await getProductReviews(a.id);
    expect(shown.summary).toEqual({ average: 5, count: 1, breakdown: [0, 0, 0, 0, 1] });
    expect((await listHomepageReviews()).map((r) => r.productName)).toEqual(["Pizza Deal"]);

    // Rejecting hides it everywhere.
    await updateReview(reviewA.id, { status: "rejected" });
    expect((await getProductReviews(a.id)).summary.count).toBe(0);
    expect(await listHomepageReviews()).toEqual([]);

    await deleteReview(reviewA.id);
    expect(await codeOf(deleteReview(reviewA.id))).toBe("NOT_FOUND");
  });

  it("puts only approved 4–5 star reviews on the homepage", async () => {
    const { orderNumber, id, a, b } = await shippedOrder();
    await updateOrderStatus(id, { orderStatus: "confirmed" });
    await updateOrderStatus(id, { orderStatus: "shipped" });
    await submitReviews({
      ...creds(orderNumber),
      name: "Bilal",
      reviews: [
        { productId: a.id, rating: 4, body: "Really nice pizza deal overall." },
        { productId: b.id, rating: 3, body: "Okay stand, a bit thin for me." },
      ],
    });
    const { items } = await listAdminReviews({ status: "pending" });
    expect(await listHomepageReviews()).toEqual([]); // nothing approved yet
    for (const r of items) await updateReview(r.id, { status: "approved" });
    expect((await getProductReviews(b.id)).summary.count).toBe(1); // 3 stars: product page only
    expect((await listHomepageReviews()).map((r) => r.rating)).toEqual([4]);
  });

  it("rejects products that are not in the order and silently drops honeypot submissions", async () => {
    const { orderNumber, id, a } = await shippedOrder();
    await updateOrderStatus(id, { orderStatus: "confirmed" });
    await updateOrderStatus(id, { orderStatus: "shipped" });
    const other = await makeProduct((await makeCategory()).id);

    expect(
      await codeOf(submitReviews({ ...creds(orderNumber), name: "Ali", reviews: [{ productId: other.id, rating: 5, body: "Never bought this one" }] })),
    ).toBe("BAD_REQUEST");
    expect(await codeOf(submitReviews({ ...creds(orderNumber), name: "Ali", reviews: [{ productId: a.id, rating: 0, body: "Rated zero stars" }] }))).toBe(
      "VALIDATION_ERROR",
    );

    const bot = await submitReviews({ ...creds(orderNumber), name: "Bot", website: "http://x", reviews: [{ productId: a.id, rating: 5, body: "Great product buy now" }] });
    expect(bot.submitted).toBe(1);
    expect((await listAdminReviews({ status: "pending" })).total).toBe(0);
  });
});
