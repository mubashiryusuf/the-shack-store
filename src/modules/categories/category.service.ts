import { conflict, notFound } from "@/lib/errors";
import { duplicateKeyField, isDuplicateKeyError } from "@/lib/db-errors";
import { generateUniqueSlug } from "@/lib/slug";
import { objectIdSchema, parseOrThrow, pickProvided } from "@/lib/validations";
import { countProductsByCategory, productExists } from "@/modules/products/product.repository";
import type { CategoryDoc } from "./category.model";
import {
  categorySlugExists,
  deleteCategoryById,
  findCategories,
  findCategoryById,
  findCategoryBySlug,
  insertCategory,
  updateCategoryById,
  type CategoryFields,
} from "./category.repository";
import type { CategoryDTO } from "./category.types";
import { categoryCreateSchema, categoryUpdateSchema } from "./category.validation";

export function toCategoryDTO(doc: CategoryDoc, productCount?: number): CategoryDTO {
  const dto: CategoryDTO = {
    id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    description: doc.description ?? "",
    image: doc.image ?? "",
    isActive: doc.isActive,
    sortOrder: doc.sortOrder ?? 0,
    seo: { title: doc.seo?.title ?? "", description: doc.seo?.description ?? "" },
    attributeTemplate: [...(doc.attributeTemplate ?? [])],
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
  if (productCount !== undefined) dto.productCount = productCount;
  return dto;
}

/** Public product filter fields (category activity is implied for listed active categories). */
const PUBLIC_PRODUCT_FILTER = { isActive: true, isArchived: false };

function parseId(id: string): string {
  const result = objectIdSchema.safeParse(id);
  if (!result.success) throw notFound("Category");
  return result.data;
}

function mapDuplicate(error: unknown): never {
  if (isDuplicateKeyError(error) && duplicateKeyField(error) === "slug") {
    throw conflict("A category with this slug already exists", { field: "slug" });
  }
  throw error;
}

export async function listPublicCategories(): Promise<CategoryDTO[]> {
  const [categories, counts] = await Promise.all([
    findCategories({ isActive: true }),
    countProductsByCategory(PUBLIC_PRODUCT_FILTER),
  ]);
  return categories.map((c) => toCategoryDTO(c, counts.get(String(c._id)) ?? 0));
}

export async function getPublicCategoryBySlug(slug: string): Promise<CategoryDTO | null> {
  const doc = await findCategoryBySlug(String(slug).trim().toLowerCase(), { isActive: true });
  if (!doc) return null;
  const counts = await countProductsByCategory({ ...PUBLIC_PRODUCT_FILTER, categoryId: doc._id });
  return toCategoryDTO(doc, counts.get(String(doc._id)) ?? 0);
}

export async function listAdminCategories(): Promise<CategoryDTO[]> {
  const [categories, counts] = await Promise.all([findCategories(), countProductsByCategory({ isArchived: false })]);
  return categories.map((c) => toCategoryDTO(c, counts.get(String(c._id)) ?? 0));
}

export async function getCategoryById(id: string): Promise<CategoryDTO> {
  const doc = await findCategoryById(parseId(id));
  if (!doc) throw notFound("Category");
  const counts = await countProductsByCategory({ isArchived: false, categoryId: doc._id });
  return toCategoryDTO(doc, counts.get(String(doc._id)) ?? 0);
}

export async function createCategory(input: unknown): Promise<CategoryDTO> {
  const data = parseOrThrow(categoryCreateSchema, input);
  let slug: string;
  if (data.slug) {
    if (await categorySlugExists(data.slug)) throw conflict("A category with this slug already exists", { field: "slug" });
    slug = data.slug;
  } else {
    slug = await generateUniqueSlug(data.name, (s) => categorySlugExists(s), "category");
  }
  const fields: CategoryFields = {
    name: data.name,
    slug,
    description: data.description,
    image: data.image ?? "",
    isActive: data.isActive,
    sortOrder: data.sortOrder,
    attributeTemplate: data.attributeTemplate,
    seo: { title: data.seo.title, description: data.seo.description },
  };
  try {
    return toCategoryDTO(await insertCategory(fields), 0);
  } catch (error) {
    mapDuplicate(error);
  }
}

/** Partial update. The slug is kept stable when only the name changes (URLs don't break). */
export async function updateCategory(id: string, input: unknown): Promise<CategoryDTO> {
  const categoryId = parseId(id);
  const parsed = parseOrThrow(categoryUpdateSchema, input);
  const data = pickProvided(parsed, input);
  const existing = await findCategoryById(categoryId);
  if (!existing) throw notFound("Category");

  if (data.slug && data.slug !== existing.slug && (await categorySlugExists(data.slug, categoryId))) {
    throw conflict("A category with this slug already exists", { field: "slug" });
  }
  const fields: Partial<CategoryFields> = {};
  if (data.name !== undefined) fields.name = data.name;
  if (data.slug !== undefined) fields.slug = data.slug;
  if (data.description !== undefined) fields.description = data.description;
  if ("image" in data) fields.image = data.image ?? "";
  if (data.isActive !== undefined) fields.isActive = data.isActive;
  if (data.sortOrder !== undefined) fields.sortOrder = data.sortOrder;
  if (data.attributeTemplate !== undefined) fields.attributeTemplate = data.attributeTemplate;
  if (data.seo !== undefined) fields.seo = { title: data.seo.title, description: data.seo.description };

  try {
    const updated = await updateCategoryById(categoryId, fields);
    if (!updated) throw notFound("Category");
    const counts = await countProductsByCategory({ isArchived: false, categoryId: updated._id });
    return toCategoryDTO(updated, counts.get(String(updated._id)) ?? 0);
  } catch (error) {
    mapDuplicate(error);
  }
}

/** Refuses to delete a category that any product (including archived ones) still references. */
export async function deleteCategory(id: string): Promise<void> {
  const categoryId = parseId(id);
  const existing = await findCategoryById(categoryId);
  if (!existing) throw notFound("Category");
  if (await productExists({ categoryId: existing._id })) {
    throw conflict("This category still has products. Move or delete them first, or deactivate the category instead.");
  }
  await deleteCategoryById(categoryId);
}
