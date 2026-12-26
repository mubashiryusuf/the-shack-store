import type { Types } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { CategoryModel, type CategoryDoc } from "./category.model";

export type CategoryFields = Omit<CategoryDoc, "_id" | "createdAt" | "updatedAt">;

const SORT = { sortOrder: 1, name: 1 } as const;

export async function findCategories(filter: { isActive?: boolean } = {}): Promise<CategoryDoc[]> {
  await connectToDatabase();
  return CategoryModel.find(filter).sort(SORT).lean<CategoryDoc[]>();
}

export async function findCategoryById(id: string | Types.ObjectId): Promise<CategoryDoc | null> {
  await connectToDatabase();
  return CategoryModel.findById(id).lean<CategoryDoc>();
}

export async function findCategoriesByIds(ids: (string | Types.ObjectId)[]): Promise<CategoryDoc[]> {
  if (ids.length === 0) return [];
  await connectToDatabase();
  return CategoryModel.find({ _id: { $in: ids } }).lean<CategoryDoc[]>();
}

export async function findCategoryBySlug(slug: string, filter: { isActive?: boolean } = {}): Promise<CategoryDoc | null> {
  await connectToDatabase();
  return CategoryModel.findOne({ slug, ...filter }).lean<CategoryDoc>();
}

export async function findActiveCategoryIds(): Promise<Types.ObjectId[]> {
  await connectToDatabase();
  const docs = await CategoryModel.find({ isActive: true }).select({ _id: 1 }).lean<{ _id: Types.ObjectId }[]>();
  return docs.map((d) => d._id);
}

export async function categorySlugExists(slug: string, excludeId?: string): Promise<boolean> {
  await connectToDatabase();
  const filter = excludeId ? { slug, _id: { $ne: excludeId } } : { slug };
  return (await CategoryModel.exists(filter)) !== null;
}

export async function insertCategory(fields: CategoryFields): Promise<CategoryDoc> {
  await connectToDatabase();
  const created = await CategoryModel.create(fields);
  return created.toObject<CategoryDoc>();
}

export async function updateCategoryById(id: string, fields: Partial<CategoryFields>): Promise<CategoryDoc | null> {
  await connectToDatabase();
  return CategoryModel.findByIdAndUpdate(id, { $set: fields }, { returnDocument: "after", runValidators: true }).lean<CategoryDoc>();
}

export async function deleteCategoryById(id: string): Promise<boolean> {
  await connectToDatabase();
  const result = await CategoryModel.deleteOne({ _id: id });
  return result.deletedCount > 0;
}
