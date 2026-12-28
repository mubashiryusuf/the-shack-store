import { Schema, model, models, type Model, type Types } from "mongoose";
import { ORDER_TYPES, PAY_METHODS, PICKUP_SOURCES, PICKUP_STATUSES, type OrderType, type PayMethod, type PickupItem, type PickupSource, type PickupStatus, type StockUse } from "./pickup.types";

export interface PickupDoc {
  _id: Types.ObjectId;
  reference: string;
  /** Idempotency key from the browser. */
  key: string;
  date: string;
  time: number;
  items: PickupItem[];
  total: number;
  name: string;
  phone: string;
  notes: string;
  status: PickupStatus;
  source: PickupSource;
  createdBy: string;
  type: OrderType;
  address: string;
  subtotal: number;
  discount: number;
  discountLabel: string;
  promoCode: string;
  paid: boolean;
  payMethod: PayMethod | "";
  cashReceived: number | null;
  /** Trading day the money came in, and the one it was given back on after a cancellation. */
  paidDate: string;
  refundDate: string;
  stockUsed: StockUse[];
  createdAt: Date;
  updatedAt: Date;
}

const itemSchema = new Schema<PickupItem>(
  {
    productId: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    qty: { type: Number, required: true, min: 1 },
    option: { type: String },
    cost: { type: Number, default: null },
  },
  { _id: false },
);

const stockUseSchema = new Schema<StockUse>(
  { itemId: { type: String, required: true }, name: { type: String, required: true }, qty: { type: Number, required: true } },
  { _id: false },
);

const pickupSchema = new Schema<PickupDoc>(
  {
    reference: { type: String, required: true },
    key: { type: String, required: true },
    date: { type: String, required: true },
    time: { type: Number, required: true },
    items: { type: [itemSchema], required: true },
    total: { type: Number, required: true, min: 0 },
    name: { type: String, required: true, maxlength: 80 },
    phone: { type: String, default: "", maxlength: 16 },
    notes: { type: String, default: "", maxlength: 300 },
    status: { type: String, enum: PICKUP_STATUSES, default: "received" },
    source: { type: String, enum: PICKUP_SOURCES, default: "website" },
    createdBy: { type: String, default: "", maxlength: 80 },
    type: { type: String, enum: ORDER_TYPES, default: "takeaway" },
    address: { type: String, default: "", maxlength: 300 },
    subtotal: { type: Number, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    discountLabel: { type: String, default: "", maxlength: 60 },
    promoCode: { type: String, default: "", maxlength: 30 },
    paid: { type: Boolean, default: false },
    payMethod: { type: String, enum: ["", ...PAY_METHODS], default: "" },
    cashReceived: { type: Number, default: null },
    paidDate: { type: String, default: "" },
    refundDate: { type: String, default: "" },
    stockUsed: { type: [stockUseSchema], default: [] },
  },
  { timestamps: true, collection: "pickups" },
);
pickupSchema.index({ reference: 1 }, { unique: true });
pickupSchema.index({ key: 1 }, { unique: true });
pickupSchema.index({ date: 1, time: 1 });
pickupSchema.index({ paidDate: 1 });
pickupSchema.index({ refundDate: 1 });
pickupSchema.index({ paid: 1, date: 1 });

export const PickupModel: Model<PickupDoc> = (models.Pickup as Model<PickupDoc>) || model<PickupDoc>("Pickup", pickupSchema);

/** Orders per pickup time. _id is `${date}#${time}`, so each time has exactly one counter. */
export interface PickupSlotDoc {
  _id: string;
  date: string;
  time: number;
  orders: number;
}

const slotSchema = new Schema<PickupSlotDoc>(
  { _id: { type: String, required: true }, date: { type: String, required: true }, time: { type: Number, required: true }, orders: { type: Number, required: true } },
  { collection: "pickupSlots" },
);
slotSchema.index({ date: 1 });

export const PickupSlotModel: Model<PickupSlotDoc> = (models.PickupSlot as Model<PickupSlotDoc>) || model<PickupSlotDoc>("PickupSlot", slotSchema);
