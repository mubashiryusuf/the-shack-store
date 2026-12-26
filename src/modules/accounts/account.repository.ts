import { connectToDatabase } from "@/lib/mongodb";
import { CustomerAccountModel, type CustomerAccountDoc } from "./account.model";

export type AccountInsert = Pick<CustomerAccountDoc, "name" | "email" | "phone" | "passwordHash">;
export type AccountProfileFields = Pick<CustomerAccountDoc, "name" | "phone" | "shippingAddress" | "city" | "province" | "postalCode">;

export async function insertAccount(fields: AccountInsert): Promise<CustomerAccountDoc> {
  await connectToDatabase();
  const created = await CustomerAccountModel.create(fields);
  return created.toObject<CustomerAccountDoc>();
}

export async function findAccountById(id: string): Promise<CustomerAccountDoc | null> {
  await connectToDatabase();
  return CustomerAccountModel.findById(id).lean<CustomerAccountDoc>();
}

export async function findAccountByEmailWithPassword(email: string): Promise<CustomerAccountDoc | null> {
  await connectToDatabase();
  return CustomerAccountModel.findOne({ email }).select("+passwordHash").lean<CustomerAccountDoc>();
}

export async function findAccountByIdWithPassword(id: string): Promise<CustomerAccountDoc | null> {
  await connectToDatabase();
  return CustomerAccountModel.findById(id).select("+passwordHash").lean<CustomerAccountDoc>();
}

export async function recordAccountLogin(id: string, at: Date): Promise<CustomerAccountDoc | null> {
  await connectToDatabase();
  return CustomerAccountModel.findByIdAndUpdate(id, { $set: { lastLoginAt: at } }, { returnDocument: "after" }).lean<CustomerAccountDoc>();
}

export async function updateAccountProfile(id: string, fields: AccountProfileFields): Promise<CustomerAccountDoc | null> {
  await connectToDatabase();
  return CustomerAccountModel.findByIdAndUpdate(id, { $set: fields }, { returnDocument: "after", runValidators: true }).lean<CustomerAccountDoc>();
}

/** Set a new password hash and revoke every existing session in the same write. */
export async function updateAccountPassword(id: string, passwordHash: string): Promise<CustomerAccountDoc | null> {
  await connectToDatabase();
  return CustomerAccountModel.findByIdAndUpdate(
    id,
    { $set: { passwordHash }, $inc: { sessionVersion: 1 } },
    { returnDocument: "after" },
  ).lean<CustomerAccountDoc>();
}

export async function incrementAccountSessionVersion(id: string): Promise<void> {
  await connectToDatabase();
  await CustomerAccountModel.updateOne({ _id: id }, { $inc: { sessionVersion: 1 } });
}
