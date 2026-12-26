import { connectToDatabase } from "@/lib/mongodb";
import { AdminUserModel, type AdminUserDoc } from "./admin.model";

export async function findAdminByEmailWithPassword(email: string): Promise<AdminUserDoc | null> {
  await connectToDatabase();
  return AdminUserModel.findOne({ email }).select("+passwordHash").lean<AdminUserDoc>();
}

export async function findAdminByIdWithPassword(id: string): Promise<AdminUserDoc | null> {
  await connectToDatabase();
  return AdminUserModel.findById(id).select("+passwordHash").lean<AdminUserDoc>();
}

export async function findAdminById(id: string): Promise<AdminUserDoc | null> {
  await connectToDatabase();
  return AdminUserModel.findById(id).lean<AdminUserDoc>();
}

export async function countAdmins(): Promise<number> {
  await connectToDatabase();
  return AdminUserModel.countDocuments();
}

export async function insertAdmin(fields: Pick<AdminUserDoc, "name" | "email" | "passwordHash" | "role">): Promise<AdminUserDoc> {
  await connectToDatabase();
  const created = await AdminUserModel.create(fields);
  return created.toObject<AdminUserDoc>();
}

/** Atomically increment the failure counter; returns the new count. */
export async function incrementFailedLogins(id: string): Promise<number> {
  await connectToDatabase();
  const doc = await AdminUserModel.findByIdAndUpdate(
    id,
    { $inc: { failedLoginAttempts: 1 } },
    { returnDocument: "after" },
  ).lean<AdminUserDoc>();
  return doc?.failedLoginAttempts ?? 0;
}

export async function lockAdmin(id: string, until: Date): Promise<void> {
  await connectToDatabase();
  await AdminUserModel.updateOne({ _id: id }, { $set: { lockedUntil: until, failedLoginAttempts: 0 } });
}

export async function recordSuccessfulLogin(id: string, at: Date): Promise<AdminUserDoc | null> {
  await connectToDatabase();
  return AdminUserModel.findByIdAndUpdate(
    id,
    { $set: { lastLoginAt: at, failedLoginAttempts: 0, lockedUntil: null } },
    { returnDocument: "after" },
  ).lean<AdminUserDoc>();
}

export async function incrementSessionVersion(id: string): Promise<AdminUserDoc | null> {
  await connectToDatabase();
  return AdminUserModel.findByIdAndUpdate(id, { $inc: { sessionVersion: 1 } }, { returnDocument: "after" }).lean<AdminUserDoc>();
}

/** Set a new password hash and revoke all existing sessions in the same write. */
export async function updatePasswordHash(id: string, passwordHash: string): Promise<AdminUserDoc | null> {
  await connectToDatabase();
  return AdminUserModel.findByIdAndUpdate(
    id,
    { $set: { passwordHash }, $inc: { sessionVersion: 1 } },
    { returnDocument: "after" },
  ).lean<AdminUserDoc>();
}
