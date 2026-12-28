import { isDuplicateKeyError } from "@/lib/db-errors";
import { connectToDatabase } from "@/lib/mongodb";
import { PickupModel, PickupSlotModel, type PickupDoc } from "./pickup.model";
import { PICKUP_RULES, slotKey } from "./pickup.rules";
import type { PayMethod, PickupStatus } from "./pickup.types";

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

export async function findPickups(filter: { date?: string; fromDate?: string; status?: PickupStatus; unpaid?: boolean }, limit = 300): Promise<PickupDoc[]> {
  await connectToDatabase();
  const query: Record<string, unknown> = {};
  if (filter.unpaid) Object.assign(query, { paid: false, status: { $nin: ["cancelled", "no_show"] } });
  if (filter.date) query.date = filter.date;
  else if (filter.fromDate) query.date = { $gte: filter.fromDate };
  if (filter.status && !filter.unpaid) query.status = filter.status;
  return PickupModel.find(query).sort({ date: 1, time: 1, createdAt: 1 }).limit(limit).lean<PickupDoc[]>();
}

/** Changes status only if it is still `from`, so two people acting at once can't both succeed. */
export async function movePickup(id: string, from: PickupStatus, to: PickupStatus): Promise<PickupDoc | null> {
  await connectToDatabase();
  return PickupModel.findOneAndUpdate({ _id: id, status: from }, { $set: { status: to } }, { returnDocument: "after" }).lean<PickupDoc>();
}

/** Records a payment on an order that is still a sale. An order already paid keeps the day its money came in. */
export async function savePayment(id: string, payMethod: PayMethod, cashReceived: number | null, date: string): Promise<PickupDoc | null> {
  await connectToDatabase();
  const open = { _id: id, status: { $nin: ["cancelled", "no_show"] as PickupStatus[] } };
  const after = { returnDocument: "after" } as const;
  return (
    (await PickupModel.findOneAndUpdate({ ...open, paid: { $ne: true } }, { $set: { paid: true, payMethod, cashReceived, paidDate: date } }, after).lean<PickupDoc>()) ??
    (await PickupModel.findOneAndUpdate(open, { $set: { payMethod, cashReceived } }, after).lean<PickupDoc>())
  );
}

/** A cancelled order that was paid: the money goes back on `date`. */
export async function markRefunded(id: string, date: string): Promise<void> {
  await connectToDatabase();
  await PickupModel.updateOne({ _id: id, paid: true, refundDate: { $in: ["", null] } }, { $set: { refundDate: date } });
}

/** Orders for the days from `from` to `to`, oldest first. */
export async function findPickupsBetween(from: string, to: string): Promise<PickupDoc[]> {
  await connectToDatabase();
  return PickupModel.find({ date: { $gte: from, $lte: to } }).sort({ date: 1, time: 1, createdAt: 1 }).lean<PickupDoc[]>();
}

/** Cash that came in and went back out on one trading day, in PKR. */
export async function sumCash(date: string): Promise<{ sales: number; refunds: number }> {
  await connectToDatabase();
  const total = async (match: Record<string, unknown>) =>
    (await PickupModel.aggregate<{ total: number }>([{ $match: { ...match, payMethod: "cash", paid: true } }, { $group: { _id: null, total: { $sum: "$total" } } }]))[0]?.total ?? 0;
  const [sales, refunds] = await Promise.all([total({ paidDate: date }), total({ refundDate: date })]);
  return { sales, refunds };
}
