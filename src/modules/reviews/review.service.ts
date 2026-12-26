import { AppError, notFound } from "@/lib/errors";
import { isDuplicateKeyError } from "@/lib/db-errors";
import { skipFor, toPaginated } from "@/lib/pagination";
import { objectIdSchema, parseOrThrow } from "@/lib/validations";
import type { Paginated } from "@/types/common";
import type { OrderDoc } from "@/modules/orders/order.model";
import { findOrderByOrderNumber } from "@/modules/orders/order.repository";
import type { ReviewDoc } from "./review.model";
import {
  countReviews,
  countReviewsByStatus,
  deleteReviewById,
  findReviewedProductIds,
  findReviews,
  insertReviews,
  ratingCounts,
  updateReviewFields,
  type ReviewFields,
} from "./review.repository";
import {
  HOMEPAGE_MIN_RATING,
  isReviewableStatus,
  type PublicReviewDTO,
  type ReviewDTO,
  type ReviewOrderLookup,
  type ReviewStatus,
  type ReviewSummary,
} from "./review.types";
import { adminReviewQuerySchema, adminReviewUpdateSchema, reviewLookupSchema, reviewSubmitSchema } from "./review.validation";

// ─── Mapping ────────────────────────────────────────────────────────────────

const iso = (d: Date | string) => new Date(d).toISOString();

function toReviewDTO(d: ReviewDoc): ReviewDTO {
  return {
    id: String(d._id),
    productId: String(d.productId),
    productName: d.productName,
    orderId: String(d.orderId),
    orderNumber: d.orderNumber,
    name: d.name,
    city: d.city,
    rating: d.rating,
    body: d.body,
    status: d.status,
    createdAt: iso(d.createdAt),
  };
}

function toPublicReviewDTO(d: ReviewDoc): PublicReviewDTO {
  return { id: String(d._id), name: d.name, city: d.city, rating: d.rating, body: d.body, productName: d.productName, createdAt: iso(d.createdAt) };
}

// ─── Customer: verify the order, then submit ────────────────────────────────

const ORDER_NOT_FOUND = "We couldn't find an order with that order number and phone number. Please check both and try again.";

/** Same rule as Track Order: number + checkout phone must match, with one message for every miss. */
async function findReviewableOrder(input: unknown): Promise<OrderDoc> {
  const { orderNumber, phone } = parseOrThrow(reviewLookupSchema, input);
  const order = await findOrderByOrderNumber(orderNumber);
  if (!order || order.phone !== phone) throw new AppError("NOT_FOUND", ORDER_NOT_FOUND);
  if (!isReviewableStatus(order.orderStatus)) {
    throw new AppError("FORBIDDEN", "You can review this order once it has been shipped. We'll send you a link on WhatsApp.");
  }
  return order;
}

/** One entry per product (an order can hold several variants of the same product). */
function uniqueItems(order: OrderDoc) {
  const seen = new Map<string, { productId: string; name: string; image: string }>();
  for (const item of order.items) {
    const id = String(item.productId);
    if (!seen.has(id)) seen.set(id, { productId: id, name: item.name, image: item.image });
  }
  return [...seen.values()];
}

export async function lookupReviewOrder(input: unknown): Promise<ReviewOrderLookup> {
  const order = await findReviewableOrder(input);
  const reviewed = new Set(await findReviewedProductIds(String(order._id)));
  return {
    orderNumber: order.orderNumber,
    firstName: order.customerName.split(/\s+/)[0] ?? "",
    city: order.city,
    items: uniqueItems(order).map((i) => ({ ...i, reviewed: reviewed.has(i.productId) })),
  };
}

/** Save the customer's reviews as pending. Products already reviewed from this order are skipped. */
export async function submitReviews(input: unknown): Promise<{ submitted: number }> {
  const data = parseOrThrow(reviewSubmitSchema, input);
  // Bots fill every field; people never see this one. Pretend it worked.
  if (data.website.trim()) return { submitted: data.reviews.length };

  const order = await findReviewableOrder(data);
  const items = new Map(uniqueItems(order).map((i) => [i.productId, i]));
  const reviewed = new Set(await findReviewedProductIds(String(order._id)));

  const fields: ReviewFields[] = [];
  const seen = new Set<string>();
  for (const r of data.reviews) {
    const item = items.get(r.productId);
    if (!item) throw new AppError("BAD_REQUEST", "One of these products is not part of this order.");
    if (reviewed.has(r.productId) || seen.has(r.productId)) continue;
    seen.add(r.productId);
    fields.push({
      productId: order.items.find((i) => String(i.productId) === r.productId)!.productId,
      productName: item.name,
      orderId: order._id,
      orderNumber: order.orderNumber,
      customerId: order.customerId ?? null,
      name: data.name,
      city: data.city,
      rating: r.rating,
      body: r.body,
      status: "pending",
    });
  }
  if (fields.length === 0) throw new AppError("CONFLICT", "You've already reviewed everything in this order. Thank you!");

  try {
    await insertReviews(fields);
  } catch (error) {
    // A double-submit raced us: the other request saved them.
    if (!isDuplicateKeyError(error)) throw error;
  }
  return { submitted: fields.length };
}

// ─── Storefront display ─────────────────────────────────────────────────────

const EMPTY_SUMMARY: ReviewSummary = { average: 0, count: 0, breakdown: [0, 0, 0, 0, 0] };

export async function getProductReviews(productId: string, limit = 30): Promise<{ summary: ReviewSummary; reviews: PublicReviewDTO[] }> {
  if (!objectIdSchema.safeParse(productId).success) return { summary: EMPTY_SUMMARY, reviews: [] };
  const [counts, docs] = await Promise.all([ratingCounts(productId), findReviews({ productId, status: "approved" }, { limit })]);
  const breakdown: ReviewSummary["breakdown"] = [0, 0, 0, 0, 0];
  let total = 0;
  let sum = 0;
  for (const c of counts) {
    if (c._id >= 1 && c._id <= 5) breakdown[c._id - 1] = c.n;
    total += c.n;
    sum += c._id * c.n;
  }
  const average = total ? Math.round((sum / total) * 10) / 10 : 0;
  return { summary: { average, count: total, breakdown }, reviews: docs.map(toPublicReviewDTO) };
}

/** Never lets a reviews failure break the product page. */
export async function getProductReviewsSafe(productId: string) {
  try {
    return await getProductReviews(productId);
  } catch (error) {
    console.error("[reviews] failed to load product reviews", error);
    return { summary: EMPTY_SUMMARY, reviews: [] as PublicReviewDTO[] };
  }
}

/** Newest approved 4–5★ reviews: shown automatically in the homepage testimonials. */
export async function listHomepageReviews(limit = 8): Promise<PublicReviewDTO[]> {
  try {
    const docs = await findReviews({ status: "approved", rating: { $gte: HOMEPAGE_MIN_RATING } }, { limit });
    return docs.map(toPublicReviewDTO);
  } catch (error) {
    console.error("[reviews] failed to load homepage reviews", error);
    return [];
  }
}

// ─── Admin moderation ───────────────────────────────────────────────────────

export async function listAdminReviews(query: unknown): Promise<Paginated<ReviewDTO> & { counts: Record<ReviewStatus, number> }> {
  const q = parseOrThrow(adminReviewQuerySchema, query ?? {});
  const [docs, total, counts] = await Promise.all([
    findReviews({ status: q.status }, { skip: skipFor(q.page, q.limit), limit: q.limit }),
    countReviews({ status: q.status }),
    countReviewsByStatus(),
  ]);
  return { ...toPaginated(docs.map(toReviewDTO), total, q.page, q.limit), counts };
}

export async function countPendingReviews(): Promise<number> {
  return countReviews({ status: "pending" });
}

export async function updateReview(id: string, input: unknown): Promise<ReviewDTO> {
  if (!objectIdSchema.safeParse(id).success) throw notFound("Review");
  const patch = parseOrThrow(adminReviewUpdateSchema, input);
  const doc = await updateReviewFields(id, { status: patch.status });
  if (!doc) throw notFound("Review");
  return toReviewDTO(doc);
}

export async function deleteReview(id: string): Promise<{ deleted: true }> {
  if (!objectIdSchema.safeParse(id).success || !(await deleteReviewById(id))) throw notFound("Review");
  return { deleted: true };
}
