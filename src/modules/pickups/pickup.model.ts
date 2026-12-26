import { Schema, model, models, type Model, type Types } from "mongoose";
import { PICKUP_SOURCES, PICKUP_STATUSES, type PickupItem, type PickupSource, type PickupStatus } from "./pickup.types";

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
  createdAt: Date;
  updatedAt: Date;
}

const itemSchema = new Schema<PickupItem>(
  {
    productId: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    qty: { type: Number, required: true, min: 1 },
  },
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
  },
  { timestamps: true, collection: "pickups" },
);
pickupSchema.index({ reference: 1 }, { unique: true });
pickupSchema.index({ key: 1 }, { unique: true });
pickupSchema.index({ date: 1, time: 1 });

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
