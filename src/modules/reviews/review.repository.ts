import { Types, type QueryFilter } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { ReviewModel, type ReviewDoc } from "./review.model";
import type { ReviewStatus } from "./review.types";

export type ReviewFields = Omit<ReviewDoc, "_id" | "createdAt" | "updatedAt">;

export async function insertReviews(fields: ReviewFields[]): Promise<void> {
  await connectToDatabase();
  await ReviewModel.insertMany(fields, { ordered: false });
}

export async function findReviewedProductIds(orderId: string): Promise<string[]> {
  await connectToDatabase();
  const docs = await ReviewModel.find({ orderId }, { productId: 1 }).lean<Pick<ReviewDoc, "productId">[]>();
  return docs.map((d) => String(d.productId));
}

export async function findReviews(filter: QueryFilter<ReviewDoc>, options: { skip?: number; limit: number }): Promise<ReviewDoc[]> {
  await connectToDatabase();
  return ReviewModel.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip(options.skip ?? 0)
    .limit(options.limit)
    .lean<ReviewDoc[]>();
}

export async function countReviews(filter: QueryFilter<ReviewDoc> = {}): Promise<number> {
  await connectToDatabase();
  return ReviewModel.countDocuments(filter);
}

export async function countReviewsByStatus(): Promise<Record<ReviewStatus, number>> {
  await connectToDatabase();
  const rows = await ReviewModel.aggregate<{ _id: ReviewStatus; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]);
  const out: Record<ReviewStatus, number> = { pending: 0, approved: 0, rejected: 0 };
  for (const r of rows) out[r._id] = r.n;
  return out;
}

/** Approved ratings for a product: [{ _id: stars, n }]. */
export async function ratingCounts(productId: string): Promise<{ _id: number; n: number }[]> {
  await connectToDatabase();
  return ReviewModel.aggregate<{ _id: number; n: number }>([
    { $match: { productId: new Types.ObjectId(productId), status: "approved" } },
    { $group: { _id: "$rating", n: { $sum: 1 } } },
  ]);
}

export async function updateReviewFields(id: string, set: Pick<ReviewDoc, "status">): Promise<ReviewDoc | null> {
  await connectToDatabase();
  return ReviewModel.findByIdAndUpdate(id, { $set: set }, { returnDocument: "after", runValidators: true }).lean<ReviewDoc>();
}

export async function deleteReviewById(id: string): Promise<boolean> {
  await connectToDatabase();
  const res = await ReviewModel.deleteOne({ _id: id });
  return res.deletedCount === 1;
}
