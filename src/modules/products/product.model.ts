import { Schema, model, models, type Model, type Types } from "mongoose";

export interface ProductDoc {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  sku: string;
  categoryId: Types.ObjectId;
  shortDescription: string;
  description: string;
  images: { url: string; alt: string }[];
  price: number;
  salePrice: number | null;
  /** What one unit costs you (admin only, never shown to customers). null = not set. */
  costPrice: number | null;
  /** Denormalised effective price (sale or base) used for sorting & price filters. */
  effectivePrice: number;
  stock: number;
  isActive: boolean;
  isFeatured: boolean;
  isArchived: boolean;
  attributes: { label: string; value: string }[];
  specifications: { label: string; value: string }[];
  /** Choices such as Size and Package; each variant is one combination of their values. */
  optionGroups: { name: string; values: { label: string; description: string }[] }[];
  variants: {
    name: string;
    sku: string;
    options: { group: string; value: string }[];
    price: number;
    salePrice: number | null;
    costPrice: number | null;
    stock: number;
    isActive: boolean;
  }[];
  seo: { title: string; description: string };
  createdAt: Date;
  updatedAt: Date;
}

// null is allowed (e.g. salePrice = no sale); Mongoose runs custom validators on null values.
const intPkr = {
  type: Number,
  min: 0,
  validate: { validator: (v: number | null) => v === null || Number.isInteger(v), message: "Must be an integer" },
};
const labelValue = new Schema(
  { label: { type: String, required: true, maxlength: 80 }, value: { type: String, required: true, maxlength: 1000 } },
  { _id: false },
);

const productSchema = new Schema<ProductDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
    sku: { type: String, required: true, trim: true, uppercase: true, maxlength: 60 },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    shortDescription: { type: String, default: "", maxlength: 300 },
    description: { type: String, default: "", maxlength: 10_000 },
    images: {
      type: [new Schema({ url: { type: String, required: true, maxlength: 2048 }, alt: { type: String, default: "", maxlength: 200 } }, { _id: false })],
      default: [],
    },
    price: { ...intPkr, required: true },
    salePrice: { ...intPkr, default: null },
    costPrice: { ...intPkr, default: null },
    effectivePrice: { ...intPkr, required: true },
    stock: { type: Number, required: true, min: 0, default: 0, validate: { validator: Number.isInteger, message: "Must be an integer" } },
    isActive: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    isArchived: { type: Boolean, default: false },
    attributes: { type: [labelValue], default: [] },
    specifications: { type: [labelValue], default: [] },
    optionGroups: {
      type: [
        new Schema(
          {
            name: { type: String, required: true, maxlength: 40 },
            values: {
              type: [
                new Schema(
                  { label: { type: String, required: true, maxlength: 60 }, description: { type: String, default: "", maxlength: 200 } },
                  { _id: false },
                ),
              ],
              default: [],
            },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    variants: {
      type: [
        new Schema(
          {
            name: { type: String, required: true, maxlength: 120 },
            options: {
              type: [new Schema({ group: { type: String, required: true }, value: { type: String, required: true } }, { _id: false })],
              default: [],
            },
            sku: { type: String, required: true, uppercase: true, trim: true, maxlength: 60 },
            price: { ...intPkr, required: true },
            salePrice: { ...intPkr, default: null },
            costPrice: { ...intPkr, default: null },
            stock: { type: Number, required: true, min: 0, default: 0 },
            isActive: { type: Boolean, default: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    seo: {
      title: { type: String, default: "", maxlength: 70 },
      description: { type: String, default: "", maxlength: 170 },
    },
  },
  { timestamps: true, collection: "products" },
);

productSchema.index({ slug: 1 }, { unique: true });
productSchema.index({ sku: 1 }, { unique: true });
// Variant SKUs must be unique across products when present.
productSchema.index({ "variants.sku": 1 }, { unique: true, partialFilterExpression: { "variants.sku": { $exists: true } } });
// Storefront listing: published products by category / featured / price / newest.
productSchema.index({ isActive: 1, isArchived: 1, categoryId: 1, createdAt: -1 });
productSchema.index({ isActive: 1, isArchived: 1, isFeatured: 1, createdAt: -1 });
productSchema.index({ isActive: 1, isArchived: 1, effectivePrice: 1 });
productSchema.index({ stock: 1 });
productSchema.index({ name: "text", shortDescription: "text", sku: "text" });

export const ProductModel: Model<ProductDoc> =
  (models.Product as Model<ProductDoc>) || model<ProductDoc>("Product", productSchema);
