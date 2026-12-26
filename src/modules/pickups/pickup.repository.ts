import { isDuplicateKeyError } from "@/lib/db-errors";
import { connectToDatabase } from "@/lib/mongodb";
import { PickupModel, PickupSlotModel, type PickupDoc } from "./pickup.model";
import { PICKUP_RULES, slotKey } from "./pickup.rules";
import type { PickupStatus } from "./pickup.types";

/** Orders already taken per slot, keyed like slotKey(). */
export async function takenSlots(dates: string[]): Promise<Map<string, number>> {
  await connectToDatabase();
  const rows = await PickupSlotModel.find({ date: { $in: dates } }).lean();
  return new Map(rows.map((r) => [r._id, r.orders]));
}

/** Takes one place in a pickup time if there is one. Check and increment are a single atomic update. */
export async function reserveSlot(date: string, time: number): Promise<boolean> {
  await connectToDatabase();
  const filter = { _id: slotKey(date, time), orders: { $lt: PICKUP_RULES.ordersPerSlot } };
  try {
    await PickupSlotModel.updateOne(filter, { $inc: { orders: 1 }, $setOnInsert: { date, time } }, { upsert: true });
    return true;
  } catch (error) {
    // The counter exists but is full, so the upsert collided on _id. Two first orders at
    // once look the same; one plain retry tells the cases apart.
    if (!isDuplicateKeyError(error)) throw error;
    return (await PickupSlotModel.updateOne(filter, { $inc: { orders: 1 } })).modifiedCount === 1;
  }
}

/** Counts a staff order towards its pickup time without a limit: staff decide what the kitchen can take. */
export async function occupySlot(date: string, time: number): Promise<void> {
  await connectToDatabase();
  const add = () => PickupSlotModel.updateOne({ _id: slotKey(date, time) }, { $inc: { orders: 1 }, $setOnInsert: { date, time } }, { upsert: true });
  await add().catch((error: unknown) => {
    if (!isDuplicateKeyError(error)) throw error; // two first orders at once: the counter exists now
    return add();
  });
}

export async function releaseSlot(date: string, time: number): Promise<void> {
  await connectToDatabase();
  await PickupSlotModel.updateOne({ _id: slotKey(date, time), orders: { $gt: 0 } }, { $inc: { orders: -1 } });
}

export async function insertPickup(fields: Omit<PickupDoc, "_id" | "createdAt" | "updatedAt">): Promise<PickupDoc> {
  await connectToDatabase();
  return (await PickupModel.create(fields)).toObject<PickupDoc>();
}

export async function findPickupByKey(key: string): Promise<PickupDoc | null> {
  await connectToDatabase();
  return PickupModel.findOne({ key }).lean<PickupDoc>();
}

export async function findPickupByReference(reference: string, phone: string): Promise<PickupDoc | null> {
  await connectToDatabase();
  return PickupModel.findOne({ reference, phone }).lean<PickupDoc>();
}

export async function findPickupById(id: string): Promise<PickupDoc | null> {
  await connectToDatabase();
  return PickupModel.findById(id).lean<PickupDoc>();
}

export async function findPickups(filter: { date?: string; fromDate?: string; status?: PickupStatus }, limit = 300): Promise<PickupDoc[]> {
  await connectToDatabase();
  const query: Record<string, unknown> = {};
  if (filter.date) query.date = filter.date;
  else if (filter.fromDate) query.date = { $gte: filter.fromDate };
  if (filter.status) query.status = filter.status;
  return PickupModel.find(query).sort({ date: 1, time: 1, createdAt: 1 }).limit(limit).lean<PickupDoc[]>();
}

/** Changes status only if it is still `from`, so two people acting at once can't both succeed. */
export async function movePickup(id: string, from: PickupStatus, to: PickupStatus): Promise<PickupDoc | null> {
  await connectToDatabase();
  return PickupModel.findOneAndUpdate({ _id: id, status: from }, { $set: { status: to } }, { returnDocument: "after" }).lean<PickupDoc>();
}
