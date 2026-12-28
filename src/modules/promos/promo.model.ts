import { Schema, model, models, type Model, type Types } from "mongoose";
import { DISCOUNT_KINDS, type PromoDTO } from "./promo.types";

export interface PromoDoc extends Omit<PromoDTO, "id"> {
  _id: Types.ObjectId;
  createdAt: Date;
}

const promoSchema = new Schema<PromoDoc>(
  {
    code: { type: String, required: true, maxlength: 20 },
    kind: { type: String, enum: DISCOUNT_KINDS, required: true },
    value: { type: Number, required: true, min: 1 },
    minOrder: { type: Number, default: 0, min: 0 },
    from: { type: String, default: "" },
    to: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: "promos" },
);
promoSchema.index({ code: 1 }, { unique: true });

export const PromoModel: Model<PromoDoc> = (models.Promo as Model<PromoDoc>) || model<PromoDoc>("Promo", promoSchema);
