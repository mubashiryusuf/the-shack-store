import { Schema, model, models, type Model, type Types } from "mongoose";

export interface AdminUserDoc {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: "owner" | "admin";
  isActive: boolean;
  /** Incremented on logout-all / password change to revoke existing sessions. */
  sessionVersion: number;
  lastLoginAt: Date | null;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const adminUserSchema = new Schema<AdminUserDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 200 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["owner", "admin"], default: "admin" },
    isActive: { type: Boolean, default: true },
    sessionVersion: { type: Number, default: 1 },
    lastLoginAt: { type: Date, default: null },
    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
  },
  { timestamps: true, collection: "adminUsers" },
);

adminUserSchema.index({ email: 1 }, { unique: true });

export const AdminUserModel: Model<AdminUserDoc> =
  (models.AdminUser as Model<AdminUserDoc>) || model<AdminUserDoc>("AdminUser", adminUserSchema);
