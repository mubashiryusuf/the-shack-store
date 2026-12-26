import { Schema, model, models, type Model, type Types } from "mongoose";

/**
 * A shopper's optional account. Guest checkout keeps working; an account only
 * adds order history, a saved delivery address and pre-filled checkout.
 * Separate collection from adminUsers so the two can never be confused.
 */
export interface CustomerAccountDoc {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  /** Default delivery address, used to pre-fill checkout. */
  shippingAddress: string;
  city: string;
  province: string;
  postalCode: string;
  isActive: boolean;
  /** Incremented on logout / password change to revoke existing sessions. */
  sessionVersion: number;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const customerAccountSchema = new Schema<CustomerAccountDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 200 },
    phone: { type: String, required: true, maxlength: 20 },
    passwordHash: { type: String, required: true, select: false },
    shippingAddress: { type: String, default: "", maxlength: 500 },
    city: { type: String, default: "", maxlength: 80 },
    province: { type: String, default: "", maxlength: 80 },
    postalCode: { type: String, default: "", maxlength: 12 },
    isActive: { type: Boolean, default: true },
    sessionVersion: { type: Number, default: 1 },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "customerAccounts" },
);

customerAccountSchema.index({ email: 1 }, { unique: true });
customerAccountSchema.index({ phone: 1 });

export const CustomerAccountModel: Model<CustomerAccountDoc> =
  (models.CustomerAccount as Model<CustomerAccountDoc>) ||
  model<CustomerAccountDoc>("CustomerAccount", customerAccountSchema);
