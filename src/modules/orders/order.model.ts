import { Schema, deleteModel, model, models, type Model, type Types } from "mongoose";
import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_PLANS,
  PAYMENT_STATUSES,
  type OrderFileRef,
  type OrderStatus,
  type PaymentMethod,
  type PaymentPlan,
  type PaymentStatus,
} from "./order.types";

export interface OrderItemDoc {
  productId: Types.ObjectId;
  /** Variant SKU when the line was a variant; null for simple products. Used for restocking. */
  variantSku: string | null;
  name: string;
  sku: string;
  variantName: string | null;
  image: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  customText: string;
  designFile: OrderFileRef | null;
}

export interface OrderDoc {
  _id: Types.ObjectId;
  orderNumber: string;
  idempotencyKey: string;
  /** SHA-256 of the normalised checkout payload; a reused key with a different payload is rejected. */
  requestHash: string;
  /** Set when the order was placed while signed in to a customer account; null for guest checkout. */
  customerId: Types.ObjectId | null;
  customerName: string;
  phone: string;
  email: string;
  shippingAddress: string;
  city: string;
  province: string;
  postalCode: string;
  landmark: string;
  items: OrderItemDoc[];
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
  currency: string;
  paymentMethod: PaymentMethod;
  paymentPlan: PaymentPlan;
  advanceAmount: number;
  balanceDue: number;
  paymentReceipt: OrderFileRef | null;
  transactionRef: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  statusHistory: { status: OrderStatus; note: string; at: Date }[];
  /** True while items' stock is reserved (false after a cancellation restock). */
  stockReserved: boolean;
  customerNote: string;
  adminNote: string;
  createdAt: Date;
  updatedAt: Date;
}

const intField = { type: Number, required: true, min: 0, validate: { validator: Number.isInteger, message: "Must be an integer" } };

const fileRefSchema = new Schema<OrderFileRef>(
  {
    key: { type: String, required: true },
    name: { type: String, default: "", maxlength: 200 },
    size: { type: Number, default: 0, min: 0 },
    contentType: { type: String, default: "", maxlength: 100 },
  },
  { _id: false },
);

const orderItemSchema = new Schema<OrderItemDoc>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantSku: { type: String, default: null },
    name: { type: String, required: true },
    sku: { type: String, required: true },
    variantName: { type: String, default: null },
    image: { type: String, default: "" },
    unitPrice: intField,
    quantity: { ...intField, min: 1 },
    lineTotal: intField,
    customText: { type: String, default: "", maxlength: 500 },
    designFile: { type: fileRefSchema, default: null },
  },
  { _id: false },
);

const statusEventSchema = new Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    note: { type: String, default: "" },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const orderSchema = new Schema<OrderDoc>(
  {
    orderNumber: { type: String, required: true },
    idempotencyKey: { type: String, required: true },
    requestHash: { type: String, default: "", select: false },
    customerId: { type: Schema.Types.ObjectId, ref: "CustomerAccount", default: null },
    customerName: { type: String, required: true, maxlength: 100 },
    phone: { type: String, required: true, maxlength: 20 },
    email: { type: String, default: "", maxlength: 200 },
    shippingAddress: { type: String, required: true, maxlength: 500 },
    city: { type: String, required: true, maxlength: 80 },
    province: { type: String, default: "", maxlength: 80 },
    postalCode: { type: String, default: "", maxlength: 12 },
    landmark: { type: String, default: "", maxlength: 200 },
    items: {
      type: [orderItemSchema],
      validate: { validator: (v: unknown[]) => v.length > 0, message: "Order must have items" },
    },
    subtotal: intField,
    deliveryFee: intField,
    tax: { ...intField, default: 0 },
    total: intField,
    currency: { type: String, default: "PKR" },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    // Older Cash on Delivery orders have no plan; they read as "full" with nothing paid in advance.
    paymentPlan: { type: String, enum: PAYMENT_PLANS, default: "full" },
    advanceAmount: { ...intField, required: false, default: 0 },
    balanceDue: { ...intField, required: false, default: 0 },
    paymentReceipt: { type: fileRefSchema, default: null },
    transactionRef: { type: String, default: "", maxlength: 100 },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, required: true, default: "pending_verification" },
    orderStatus: { type: String, enum: ORDER_STATUSES, required: true, default: "pending" },
    statusHistory: { type: [statusEventSchema], default: [] },
    stockReserved: { type: Boolean, default: true },
    customerNote: { type: String, default: "", maxlength: 1000 },
    adminNote: { type: String, default: "", maxlength: 5000 },
  },
  { timestamps: true, collection: "orders" },
);

orderSchema.index({ orderNumber: 1 }, { unique: true });
orderSchema.index({ idempotencyKey: 1 }, { unique: true });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ phone: 1 });
orderSchema.index({ customerId: 1, createdAt: -1 }, { partialFilterExpression: { customerId: { $type: "objectId" } } });

// In development, hot reload re-runs this file but Mongoose keeps the model compiled
// from the OLD schema, so new fields (e.g. customerId) would be silently dropped
// from writes and filters until a restart. Recompile from the current schema instead.
if (process.env.NODE_ENV !== "production" && models.Order) deleteModel("Order");

export const OrderModel: Model<OrderDoc> = (models.Order as Model<OrderDoc>) || model<OrderDoc>("Order", orderSchema);
