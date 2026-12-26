import { Schema, model, models, type Model, type Types } from "mongoose";
import { REVIEW_STATUSES, type ReviewStatus } from "./review.types";

/**
 * A product review from a verified order (order number + checkout phone).
 * Nothing is public until an admin approves it; approved 4–5★ reviews also
 * appear in the homepage testimonials.
 */
export interface ReviewDoc {
  _id: Types.ObjectId;
  productId: Types.ObjectId;
  /** Snapshot of the product name at review time (shown on the homepage). */
  productName: string;
  orderId: Types.ObjectId;
  orderNumber: string;
  /** The order's customer account, if it was placed while signed in. */
  customerId: Types.ObjectId | null;
  name: string;
  city: string;
  rating: number;
  body: string;
  status: ReviewStatus;
  createdAt: Date;
  updatedAt: Date;
}

const reviewSchema = new Schema<ReviewDoc>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    productName: { type: String, required: true, maxlength: 200 },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    orderNumber: { type: String, required: true, maxlength: 20 },
    customerId: { type: Schema.Types.ObjectId, ref: "CustomerAccount", default: null },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    city: { type: String, default: "", trim: true, maxlength: 60 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    body: { type: String, required: true, maxlength: 1000 },
    status: { type: String, enum: REVIEW_STATUSES, default: "pending" },
  },
  { timestamps: true, collection: "reviews" },
);

// One review per product per order.
reviewSchema.index({ orderId: 1, productId: 1 }, { unique: true });
reviewSchema.index({ productId: 1, status: 1, createdAt: -1 });
reviewSchema.index({ status: 1, createdAt: -1 });
// Homepage: newest approved reviews with 4+ stars.
reviewSchema.index({ status: 1, rating: 1, createdAt: -1 });

export const ReviewModel: Model<ReviewDoc> = (models.Review as Model<ReviewDoc>) || model<ReviewDoc>("Review", reviewSchema);
