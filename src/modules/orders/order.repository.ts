import { Types, type QueryFilter } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { OrderModel, type OrderDoc } from "./order.model";
import type { OrderStatus } from "./order.types";

export type OrderFields = Omit<OrderDoc, "_id" | "createdAt" | "updatedAt">;
export type OrderFilter = QueryFilter<OrderDoc>;

export async function findOrderById(id: string): Promise<OrderDoc | null> {
  await connectToDatabase();
  return OrderModel.findById(id).lean<OrderDoc>();
}

export async function findOrderByIdempotencyKey(idempotencyKey: string): Promise<OrderDoc | null> {
  await connectToDatabase();
  return OrderModel.findOne({ idempotencyKey }).select("+requestHash").lean<OrderDoc>();
}

export async function findOrders(filter: OrderFilter, options: { skip: number; limit: number }): Promise<OrderDoc[]> {
  await connectToDatabase();
  return OrderModel.find(filter).sort({ createdAt: -1, _id: -1 }).skip(options.skip).limit(options.limit).lean<OrderDoc[]>();
}

export async function countOrders(filter: OrderFilter = {}): Promise<number> {
  await connectToDatabase();
  return OrderModel.countDocuments(filter);
}

export async function orderExistsForProduct(productId: string): Promise<boolean> {
  await connectToDatabase();
  return (await OrderModel.exists({ "items.productId": new Types.ObjectId(productId) })) !== null;
}

/** Insert an order. Throws the raw E11000 error on orderNumber/idempotencyKey collisions (handled by the service). */
export async function insertOrder(fields: OrderFields): Promise<OrderDoc> {
  await connectToDatabase();
  const created = await OrderModel.create(fields);
  return created.toObject<OrderDoc>();
}

/**
 * Move an order from `from` to `to` atomically. The filter on the current
 * status means two concurrent admins cannot both apply a transition.
 * When `releaseReservation` is set, `stockReserved` is flipped to false in the
 * same write. Returns the document *before* the update (null if the order was
 * not in `from` any more) so the caller knows whether stock was still reserved.
 */
export async function transitionOrderStatus(
  id: string,
  from: OrderStatus,
  to: OrderStatus,
  note: string,
  releaseReservation: boolean,
): Promise<OrderDoc | null> {
  await connectToDatabase();
  const set: Record<string, unknown> = { orderStatus: to };
  if (releaseReservation) set.stockReserved = false;
  return OrderModel.findOneAndUpdate(
    { _id: id, orderStatus: from },
    { $set: set, $push: { statusHistory: { status: to, note, at: new Date() } } },
    { returnDocument: "before" },
  ).lean<OrderDoc>();
}

export async function updateOrderFields(
  id: string,
  fields: Partial<Pick<OrderDoc, "paymentStatus" | "adminNote">>,
): Promise<OrderDoc | null> {
  await connectToDatabase();
  return OrderModel.findByIdAndUpdate(id, { $set: fields }, { returnDocument: "after", runValidators: true }).lean<OrderDoc>();
}

export async function findOrderByOrderNumber(orderNumber: string): Promise<OrderDoc | null> {
  await connectToDatabase();
  return OrderModel.findOne({ orderNumber }).lean<OrderDoc>();
}

/** Orders placed from one customer account, newest first. */
export async function findOrdersByCustomer(customerId: string, options: { skip: number; limit: number }): Promise<OrderDoc[]> {
  await connectToDatabase();
  return OrderModel.find({ customerId: new Types.ObjectId(customerId) })
    .sort({ createdAt: -1, _id: -1 })
    .skip(options.skip)
    .limit(options.limit)
    .lean<OrderDoc[]>();
}

export async function countOrdersByCustomer(customerId: string): Promise<number> {
  await connectToDatabase();
  return OrderModel.countDocuments({ customerId: new Types.ObjectId(customerId) });
}
