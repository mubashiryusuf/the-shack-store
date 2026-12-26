import { Schema, model, models, type Model, type Types } from "mongoose";

export interface CategoryDoc {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  image: string;
  isActive: boolean;
  sortOrder: number;
  seo: { title: string; description: string };
  attributeTemplate: string[];
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<CategoryDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
    description: { type: String, default: "", maxlength: 2000 },
    image: { type: String, default: "", maxlength: 2048 },
    isActive: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    attributeTemplate: { type: [String], default: [] },
    seo: {
      title: { type: String, default: "", maxlength: 70 },
      description: { type: String, default: "", maxlength: 170 },
    },
  },
  { timestamps: true, collection: "categories" },
);

categorySchema.index({ slug: 1 }, { unique: true });
categorySchema.index({ isActive: 1, sortOrder: 1, name: 1 });

export const CategoryModel: Model<CategoryDoc> =
  (models.Category as Model<CategoryDoc>) || model<CategoryDoc>("Category", categorySchema);
