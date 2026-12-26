import { Types, type QueryFilter, type SortOrder } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { ProductModel, type ProductDoc } from "./product.model";

export type ProductFields = Omit<ProductDoc, "_id" | "createdAt" | "updatedAt">;
export type ProductFilter = QueryFilter<ProductDoc>;
export type ProductSortSpec = Record<string, SortOrder>;

export async function findProducts(
  filter: ProductFilter,
  options: { sort?: ProductSortSpec; skip?: number; limit?: number } = {},
): Promise<ProductDoc[]> {
  await connectToDatabase();
  let query = ProductModel.find(filter).sort(options.sort ?? { createdAt: -1, _id: -1 });
  if (options.skip) query = query.skip(options.skip);
  if (options.limit) query = query.limit(options.limit);
  return query.lean<ProductDoc[]>();
}

export async function countProducts(filter: ProductFilter): Promise<number> {
  await connectToDatabase();
  return ProductModel.countDocuments(filter);
}

export async function findProductById(id: string | Types.ObjectId): Promise<ProductDoc | null> {
  await connectToDatabase();
  return ProductModel.findById(id).lean<ProductDoc>();
}

export async function findProductsByIds(ids: (string | Types.ObjectId)[]): Promise<ProductDoc[]> {
  if (ids.length === 0) return [];
  await connectToDatabase();
  return ProductModel.find({ _id: { $in: ids } }).lean<ProductDoc[]>();
}

export async function findOneProduct(filter: ProductFilter): Promise<ProductDoc | null> {
  await connectToDatabase();
  return ProductModel.findOne(filter).lean<ProductDoc>();
}

export async function findProductSlugs(filter: ProductFilter): Promise<{ slug: string; updatedAt: Date; images?: { url: string }[] }[]> {
  await connectToDatabase();
  return ProductModel.find(filter)
    .select({ slug: 1, updatedAt: 1, "images.url": 1, _id: 0 })
    .sort({ updatedAt: -1 })
    .lean<{ slug: string; updatedAt: Date; images?: { url: string }[] }[]>();
}

/** Name + slug of matching products, A–Z (for link pickers). */
export async function findProductNames(filter: ProductFilter): Promise<{ slug: string; name: string }[]> {
  await connectToDatabase();
  return ProductModel.find(filter).select({ slug: 1, name: 1, _id: 0 }).sort({ name: 1 }).lean<{ slug: string; name: string }[]>();
}

/** Product counts grouped by category id (as string). */
export async function countProductsByCategory(filter: ProductFilter): Promise<Map<string, number>> {
  await connectToDatabase();
  const rows = await ProductModel.aggregate<{ _id: Types.ObjectId; count: number }>([
    { $match: filter },
    { $group: { _id: "$categoryId", count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.count]));
}

export async function productExists(filter: ProductFilter): Promise<boolean> {
  await connectToDatabase();
  return (await ProductModel.exists(filter)) !== null;
}

export async function insertProduct(fields: ProductFields): Promise<ProductDoc> {
  await connectToDatabase();
  const created = await ProductModel.create(fields);
  return created.toObject<ProductDoc>();
}

/**
 * Update a product. When `expectedUpdatedAt` is given the write only applies if
 * the document has not changed since it was read (optimistic concurrency; stock
 * reservations bump `updatedAt`), and `null` is returned on a mismatch.
 */
export async function updateProductById(
  id: string,
  fields: Partial<ProductFields>,
  expectedUpdatedAt?: Date,
): Promise<ProductDoc | null> {
  await connectToDatabase();
  const filter: ProductFilter = expectedUpdatedAt ? { _id: id, updatedAt: expectedUpdatedAt } : { _id: id };
  return ProductModel.findOneAndUpdate(filter, { $set: fields }, { returnDocument: "after", runValidators: true }).lean<ProductDoc>();
}

export async function deleteProductById(id: string): Promise<boolean> {
  await connectToDatabase();
  const result = await ProductModel.deleteOne({ _id: id });
  return result.deletedCount > 0;
}

/**
 * Atomically take `quantity` units of stock. Returns false when there is not
 * enough stock (or the product/variant no longer qualifies). The `$gte` guard
 * inside the filter makes concurrent checkouts safe without transactions.
 *
 * Variant lines decrement both the variant's stock and the product-level total.
 */
export async function reserveStock(productId: string, variantSku: string | null, quantity: number): Promise<boolean> {
  await connectToDatabase();
  const _id = new Types.ObjectId(productId);
  if (variantSku) {
    const result = await ProductModel.updateOne(
      { _id, variants: { $elemMatch: { sku: variantSku, isActive: true, stock: { $gte: quantity } } } },
      { $inc: { "variants.$.stock": -quantity, stock: -quantity } },
    );
    return result.modifiedCount === 1;
  }
  const result = await ProductModel.updateOne(
    { _id, stock: { $gte: quantity }, "variants.0": { $exists: false } },
    { $inc: { stock: -quantity } },
  );
  return result.modifiedCount === 1;
}

/**
 * Return previously reserved stock. Product-level stock mirrors the sum of
 * *active* variants, so it is only incremented when the variant is still active.
 * If the product/variant was deleted in the meantime there is nothing to restore.
 */
export async function releaseStock(productId: string, variantSku: string | null, quantity: number): Promise<void> {
  await connectToDatabase();
  const _id = new Types.ObjectId(productId);
  if (variantSku) {
    const active = await ProductModel.updateOne(
      { _id, variants: { $elemMatch: { sku: variantSku, isActive: true } } },
      { $inc: { "variants.$.stock": quantity, stock: quantity } },
    );
    if (active.matchedCount === 0) {
      await ProductModel.updateOne({ _id, "variants.sku": variantSku }, { $inc: { "variants.$.stock": quantity } });
    }
    return;
  }
  await ProductModel.updateOne({ _id }, { $inc: { stock: quantity } });
}
