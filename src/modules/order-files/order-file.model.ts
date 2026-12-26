import { Schema, model, models, type Model, type Types } from "mongoose";

export const ORDER_FILE_KINDS = ["design", "receipt"] as const;
export type OrderFileKind = (typeof ORDER_FILE_KINDS)[number];

/**
 * A customer upload (design reference or payment receipt), stored in MongoDB
 * like product images so uploads work on any host without extra storage.
 * Unlike product images these are PRIVATE: only admins can download them.
 *
 * Files are uploaded before the order exists (a design is chosen on the product
 * page, the receipt at checkout). Until an order claims them they carry an
 * `expiresAt` date and MongoDB's TTL monitor deletes abandoned uploads.
 */
export interface OrderFileDoc {
  _id: Types.ObjectId;
  /** Random, unguessable public id. */
  key: string;
  kind: OrderFileKind;
  data: Buffer;
  contentType: string;
  size: number;
  originalName: string;
  orderId: Types.ObjectId | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const orderFileSchema = new Schema<OrderFileDoc>(
  {
    key: { type: String, required: true },
    kind: { type: String, enum: ORDER_FILE_KINDS, required: true },
    data: { type: Buffer, required: true },
    contentType: { type: String, required: true, maxlength: 100 },
    size: { type: Number, required: true, min: 0 },
    originalName: { type: String, default: "", maxlength: 200 },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", default: null },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "orderFiles" },
);

orderFileSchema.index({ key: 1 }, { unique: true });
orderFileSchema.index({ orderId: 1 }, { partialFilterExpression: { orderId: { $type: "objectId" } } });
// Documents whose expiresAt is null (attached to an order) are never removed.
orderFileSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OrderFileModel: Model<OrderFileDoc> =
  (models.OrderFile as Model<OrderFileDoc>) || model<OrderFileDoc>("OrderFile", orderFileSchema);
