import { randomBytes } from "node:crypto";
import type { Types } from "mongoose";
import type { z } from "zod";
import { AppError, conflict, notFound } from "@/lib/errors";
import { duplicateKeyField, isDuplicateKeyError } from "@/lib/db-errors";
import { skipFor, toPaginated } from "@/lib/pagination";
import { generateUniqueSlug } from "@/lib/slug";
import { escapeRegex } from "@/lib/utils";
import { fieldError, objectIdSchema, parseOrThrow, pickProvided } from "@/lib/validations";
import type { Paginated } from "@/types/common";
import type { CategoryDoc } from "@/modules/categories/category.model";
import {
  findActiveCategoryIds,
  findCategoriesByIds,
  findCategoryById,
  findCategoryBySlug,
} from "@/modules/categories/category.repository";
import { orderExistsForProduct } from "@/modules/orders/order.repository";
import type { ProductDoc } from "./product.model";
import { findProductNames,
  countProducts,
  deleteProductById,
  findOneProduct,
  findProductById,
  findProductSlugs,
  findProducts,
  insertProduct,
  productExists,
  updateProductById,
  type ProductFields,
  type ProductFilter,
  type ProductSortSpec,
} from "./product.repository";
import { LOW_STOCK_THRESHOLD, effectivePrice, type ProductDTO, type ProductVariant } from "./product.types";
import {
  adminProductQuerySchema,
  productCreateSchema,
  productStatusSchema,
  productUpdateSchema,
  publicProductQuerySchema,
} from "./product.validation";

// ─── Mapping ────────────────────────────────────────────────────────────────

type CategoryMap = Map<string, Pick<CategoryDoc, "_id" | "name" | "slug">>;

/**
 * Map a product document to its DTO. `publicView` hides inactive variants
 * (storefront); the admin view returns everything.
 */
export function toProductDTO(doc: ProductDoc, categories: CategoryMap, publicView = false): ProductDTO {
  const category = categories.get(String(doc.categoryId));
  const variants: ProductVariant[] = (doc.variants ?? [])
    .filter((v) => !publicView || v.isActive)
    .map((v) => ({
      name: v.name,
      sku: v.sku,
      options: (v.options ?? []).map((o) => ({ group: o.group, value: o.value })),
      price: v.price,
      salePrice: v.salePrice ?? null,
      // Cost is business-private: never included in storefront responses.
      costPrice: publicView ? null : (v.costPrice ?? null),
      stock: v.stock,
      isActive: v.isActive,
    }));
  return {
    id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    sku: doc.sku,
    category: category ? { id: String(category._id), name: category.name, slug: category.slug } : null,
    shortDescription: doc.shortDescription ?? "",
    description: doc.description ?? "",
    images: (doc.images ?? []).map((i) => ({ url: i.url, alt: i.alt ?? "" })),
    price: doc.price,
    salePrice: doc.salePrice ?? null,
    costPrice: publicView ? null : (doc.costPrice ?? null),
    stock: doc.stock,
    isActive: doc.isActive,
    isFeatured: doc.isFeatured,
    isArchived: doc.isArchived,
    attributes: (doc.attributes ?? []).map((a) => ({ label: a.label, value: a.value })),
    specifications: (doc.specifications ?? []).map((s) => ({ label: s.label, value: s.value })),
    optionGroups: (doc.optionGroups ?? []).map((g) => ({
      name: g.name,
      values: (g.values ?? []).map((v) => ({ label: v.label, description: v.description ?? "" })),
    })),
    variants,
    seo: { title: doc.seo?.title ?? "", description: doc.seo?.description ?? "" },
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

async function categoryMapFor(docs: ProductDoc[]): Promise<CategoryMap> {
  const ids = [...new Set(docs.map((d) => String(d.categoryId)))];
  const categories = await findCategoriesByIds(ids);
  return new Map(categories.map((c) => [String(c._id), c]));
}

async function toDTOs(docs: ProductDoc[], publicView: boolean): Promise<ProductDTO[]> {
  const map = await categoryMapFor(docs);
  return docs.map((d) => toProductDTO(d, map, publicView));
}

async function toDTO(doc: ProductDoc, publicView: boolean): Promise<ProductDTO> {
  const [dto] = await toDTOs([doc], publicView);
  return dto;
}

function parseId(id: string): string {
  const result = objectIdSchema.safeParse(id);
  if (!result.success) throw notFound("Product");
  return result.data;
}

// ─── Public queries ─────────────────────────────────────────────────────────

/** Filter for storefront-visible products: published, not archived, in an active category. */
async function publicFilter(extra: ProductFilter = {}): Promise<ProductFilter> {
  const activeCategoryIds = await findActiveCategoryIds();
  return { isActive: true, isArchived: false, categoryId: { $in: activeCategoryIds }, ...extra };
}

function searchClause(search: string | undefined): ProductFilter {
  if (!search) return {};
  const pattern = new RegExp(escapeRegex(search), "i");
  // Variant SKUs are the customer-facing order codes (e.g. "LAE-20V").
  return { $or: [{ name: pattern }, { shortDescription: pattern }, { sku: pattern }, { "variants.sku": pattern }] };
}

const SORTS: Record<"newest" | "price_asc" | "price_desc", ProductSortSpec> = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { effectivePrice: 1, createdAt: -1, _id: -1 },
  price_desc: { effectivePrice: -1, createdAt: -1, _id: -1 },
};

export async function listPublicProducts(query: unknown): Promise<Paginated<ProductDTO>> {
  const q = parseOrThrow(publicProductQuerySchema, query ?? {});
  const extra: ProductFilter = { ...searchClause(q.search) };

  let filter: ProductFilter;
  if (q.category) {
    const category = await findCategoryBySlug(q.category, { isActive: true });
    if (!category) return toPaginated([], 0, q.page, q.limit);
    filter = { isActive: true, isArchived: false, categoryId: category._id, ...extra };
  } else {
    filter = await publicFilter(extra);
  }
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    filter.effectivePrice = {
      ...(q.minPrice !== undefined ? { $gte: q.minPrice } : {}),
      ...(q.maxPrice !== undefined ? { $lte: q.maxPrice } : {}),
    };
  }
  if (q.featured) filter.isFeatured = true;

  const [docs, total] = await Promise.all([
    findProducts(filter, { sort: SORTS[q.sort], skip: skipFor(q.page, q.limit), limit: q.limit }),
    countProducts(filter),
  ]);
  return toPaginated(await toDTOs(docs, true), total, q.page, q.limit);
}

export async function getPublicProductBySlug(slug: string): Promise<ProductDTO | null> {
  const doc = await findOneProduct(await publicFilter({ slug: String(slug).trim().toLowerCase() }));
  return doc ? toDTO(doc, true) : null;
}

function clampLimit(limit: number, max = 48): number {
  return Number.isInteger(limit) && limit > 0 ? Math.min(limit, max) : 8;
}

export async function getNewestProducts(limit = 8): Promise<ProductDTO[]> {
  const docs = await findProducts(await publicFilter(), { sort: SORTS.newest, limit: clampLimit(limit) });
  return toDTOs(docs, true);
}

export async function getRelatedProducts(product: ProductDTO, limit = 4): Promise<ProductDTO[]> {
  if (!product.category) return [];
  const filter = await publicFilter();
  // Restrict to the product's own category, but only if that category is active.
  const activeIds = (filter.categoryId as { $in: Types.ObjectId[] }).$in;
  const categoryId = activeIds.find((id) => String(id) === product.category?.id);
  if (!categoryId) return [];
  const n = clampLimit(limit);
  const docs = await findProducts(
    { ...filter, categoryId, _id: { $ne: parseId(product.id) } },
    { sort: SORTS.newest, limit: n },
  );
  // Small collections: top up with featured pieces from other active collections.
  if (docs.length < n) {
    const more = await findProducts(
      { ...filter, categoryId: { $in: activeIds.filter((id) => !id.equals(categoryId)) }, isFeatured: true },
      { sort: SORTS.newest, limit: n - docs.length },
    );
    docs.push(...more);
  }
  return toDTOs(docs, true);
}

/** Lowest selling price of a product: its cheapest active option, or its own price. */
export function lowestSellingPrice(p: Pick<ProductDTO, "price" | "salePrice" | "variants">): number {
  const active = p.variants.filter((v) => v.isActive);
  return active.length > 0 ? Math.min(...active.map((v) => effectivePrice(v))) : effectivePrice(p);
}

export interface CollectionSummary {
  /** Cheapest live product in the collection: the one true "from" price. */
  fromPrice: number;
  /** A real product photo for the collection's circle (cheapest product with a photo). */
  image: string;
  productCount: number;
}

/**
 * Per-collection "from" price and photo, computed from the live products so the
 * category price can never disagree with the product prices.
 */
export async function getCollectionSummaries(): Promise<Record<string, CollectionSummary>> {
  const docs = await findProducts(await publicFilter(), { sort: SORTS.price_asc, limit: 500 });
  const products = await toDTOs(docs, true);
  const out: Record<string, CollectionSummary> = {};
  for (const p of products) {
    const slug = p.category?.slug;
    if (!slug) continue;
    const price = lowestSellingPrice(p);
    const entry = out[slug];
    if (!entry) {
      out[slug] = { fromPrice: price, image: p.images[0]?.url ?? "", productCount: 1 };
      continue;
    }
    entry.productCount += 1;
    if (price < entry.fromPrice) entry.fromPrice = price;
    if (!entry.image && p.images[0]?.url) entry.image = p.images[0].url;
  }
  return out;
}

export async function listPublicProductSitemapEntries(): Promise<{ slug: string; updatedAt: string; images: string[] }[]> {
  const rows = await findProductSlugs(await publicFilter());
  return rows.map((r) => ({
    slug: r.slug,
    updatedAt: new Date(r.updatedAt).toISOString(),
    images: (r.images ?? []).map((i) => i.url).filter(Boolean),
  }));
}

/** Products shown in the store, for admin link pickers ("/products/<slug>"). */
export async function listProductLinkOptions(): Promise<{ slug: string; name: string }[]> {
  return findProductNames(await publicFilter());
}

// ─── Admin queries ──────────────────────────────────────────────────────────

export async function listAdminProducts(query: unknown): Promise<Paginated<ProductDTO>> {
  const q = parseOrThrow(adminProductQuerySchema, query ?? {});
  const filter: ProductFilter = { ...searchClause(q.search) };
  switch (q.status) {
    case "active":
      Object.assign(filter, { isActive: true, isArchived: false });
      break;
    case "inactive":
      Object.assign(filter, { isActive: false, isArchived: false });
      break;
    case "archived":
      filter.isArchived = true;
      break;
    default:
      filter.isArchived = false; // "all" = everything that is not archived
  }
  if (q.categoryId) filter.categoryId = q.categoryId;
  if (q.lowStock) filter.stock = { $lte: LOW_STOCK_THRESHOLD };

  const [docs, total] = await Promise.all([
    findProducts(filter, { sort: SORTS.newest, skip: skipFor(q.page, q.limit), limit: q.limit }),
    countProducts(filter),
  ]);
  return toPaginated(await toDTOs(docs, false), total, q.page, q.limit);
}

export async function getProductById(id: string): Promise<ProductDTO> {
  const doc = await findProductById(parseId(id));
  if (!doc) throw notFound("Product");
  return toDTO(doc, false);
}

// ─── Mutations ──────────────────────────────────────────────────────────────

type VariantFields = ProductFields["variants"][number];

/**
 * When variants exist, the product-level price/salePrice mirror the cheapest
 * active variant (by effective price) and stock is the sum of active variant
 * stock. Without variants the given values are used as-is.
 */
export function derivePricing(input: {
  price: number;
  salePrice: number | null;
  stock: number;
  variants: VariantFields[];
}): Pick<ProductFields, "price" | "salePrice" | "stock" | "effectivePrice"> {
  if (input.variants.length === 0) {
    return {
      price: input.price,
      salePrice: input.salePrice,
      stock: input.stock,
      effectivePrice: effectivePrice(input),
    };
  }
  const active = input.variants.filter((v) => v.isActive);
  const pool = active.length > 0 ? active : input.variants;
  const cheapest = pool.reduce((best, v) => (effectivePrice(v) < effectivePrice(best) ? v : best));
  return {
    price: cheapest.price,
    salePrice: cheapest.salePrice,
    stock: active.reduce((sum, v) => sum + v.stock, 0),
    effectivePrice: effectivePrice(cheapest),
  };
}

type OptionGroups = ProductFields["optionGroups"];

function optionsError(message: string): AppError {
  return new AppError("VALIDATION_ERROR", message, { formErrors: [], fieldErrors: { variants: [message] } });
}

/**
 * With option groups, every variant must pick exactly one defined value per
 * group, and each combination may appear only once. Without groups, variants
 * are a plain list of named options.
 */
function assertOptionsConsistent(groups: OptionGroups, variants: VariantInput[]): void {
  const names = groups.map((g) => g.name.trim().toLowerCase());
  if (new Set(names).size !== names.length) throw optionsError("Each option group needs a different name");
  for (const g of groups) {
    const labels = g.values.map((v) => v.label.trim().toLowerCase());
    if (new Set(labels).size !== labels.length) throw optionsError(`"${g.name}" has the same value twice`);
  }
  if (groups.length === 0) {
    if (variants.some((v) => !v.name.trim())) throw optionsError("Every option needs a name");
    return;
  }
  if (variants.length === 0) {
    throw optionsError("Add at least one combination with a price in the price table, or remove the option groups");
  }
  const seen = new Set<string>();
  for (const v of variants) {
    const opts = v.options ?? [];
    if (opts.length !== groups.length) throw optionsError("Every combination must have a value for each option");
    const key = groups
      .map((g) => {
        const chosen = opts.find((o) => o.group === g.name);
        if (!chosen || !g.values.some((val) => val.label === chosen.value)) {
          throw optionsError(`A combination uses a value that isn't in "${g.name}"`);
        }
        return chosen.value;
      })
      .join("\u0000");
    if (seen.has(key)) throw optionsError("The same combination appears twice");
    seen.add(key);
  }
}

async function assertCategoryExists(categoryId: string): Promise<void> {
  if (!(await findCategoryById(categoryId))) throw fieldError("categoryId", "Selected category does not exist");
}

/**
 * SKUs are unique across BOTH product-level and variant-level SKUs, so an SKU on
 * an order line / invoice always identifies exactly one sellable item.
 */
async function assertSkusAvailable(sku: string, variantSkus: string[], excludeId?: string): Promise<void> {
  if (variantSkus.includes(sku)) {
    throw new AppError("VALIDATION_ERROR", "A variant SKU cannot be the same as the product SKU", {
      formErrors: [],
      fieldErrors: { variants: ["A variant SKU cannot be the same as the product SKU"] },
    });
  }
  const notSelf: ProductFilter = excludeId ? { _id: { $ne: excludeId } } : {};
  if (await productExists({ $or: [{ sku }, { "variants.sku": sku }], ...notSelf })) {
    throw conflict(`SKU "${sku}" is already used by another product or variant`, { field: "sku" });
  }
  if (
    variantSkus.length > 0 &&
    (await productExists({ $or: [{ sku: { $in: variantSkus } }, { "variants.sku": { $in: variantSkus } }], ...notSelf }))
  ) {
    throw conflict("One of the variant SKUs is already used by another product", { field: "variants" });
  }
}

/** Translate a Mongo duplicate key error into a friendly CONFLICT. */
function mapDuplicate(error: unknown): never {
  if (isDuplicateKeyError(error)) {
    const field = duplicateKeyField(error);
    if (field === "slug") throw conflict("A product with this slug already exists", { field: "slug" });
    if (field === "sku") throw conflict("This SKU is already used by another product", { field: "sku" });
    if (field === "variants.sku") throw conflict("One of the variant SKUs is already used by another product", { field: "variants" });
    throw conflict("A product with these details already exists");
  }
  throw error;
}

type VariantInput = {
  name: string;
  sku?: string;
  options?: { group: string; value: string }[];
  price: number;
  salePrice: number | null;
  costPrice?: number | null;
  stock: number;
  isActive: boolean;
};

/** Random internal ID (e.g. "P-3F9A1C2B"); checked against existing product and variant IDs. */
async function generateSku(prefix: "P" | "V", taken: Set<string>): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const candidate = `${prefix}-${randomBytes(4).toString("hex").toUpperCase()}`;
    if (taken.has(candidate)) continue;
    if (!(await productExists({ $or: [{ sku: candidate }, { "variants.sku": candidate }] }))) {
      taken.add(candidate);
      return candidate;
    }
  }
  throw new AppError("INTERNAL_ERROR", "Could not generate a product ID. Please try again.");
}

/** Give every variant an internal ID (keeping existing ones) and normalise cost. */
async function toVariantFields(variants: VariantInput[], taken: Set<string>): Promise<VariantFields[]> {
  const out: VariantFields[] = [];
  for (const v of variants) {
    const options = (v.options ?? []).map((o) => ({ group: o.group, value: o.value }));
    out.push({
      // With option groups the name is always generated, e.g. "Large · Tikka".
      name: options.length > 0 ? options.map((o) => o.value).join(" · ") : v.name,
      sku: v.sku ?? (await generateSku("V", taken)),
      options,
      price: v.price,
      salePrice: v.salePrice,
      costPrice: v.costPrice ?? null,
      stock: v.stock,
      isActive: v.isActive,
    });
  }
  return out;
}

export async function createProduct(input: unknown): Promise<ProductDTO> {
  const data = parseOrThrow(productCreateSchema, input);
  await assertCategoryExists(data.categoryId);
  assertOptionsConsistent(data.optionGroups, data.variants);
  const taken = new Set(data.variants.map((v) => v.sku).filter((s): s is string => Boolean(s)));
  const sku = data.sku ?? (await generateSku("P", taken));
  const variants = await toVariantFields(data.variants, taken);
  await assertSkusAvailable(sku, variants.map((v) => v.sku));

  let slug: string;
  if (data.slug) {
    if (await productExists({ slug: data.slug })) throw conflict("A product with this slug already exists", { field: "slug" });
    slug = data.slug;
  } else {
    slug = await generateUniqueSlug(data.name, (s) => productExists({ slug: s }), "product");
  }

  const fields: ProductFields = {
    name: data.name,
    slug,
    sku,
    categoryId: data.categoryId as unknown as Types.ObjectId, // cast by Mongoose
    shortDescription: data.shortDescription,
    description: data.description,
    images: data.images.map((i) => ({ url: i.url, alt: i.alt })),
    ...derivePricing({ price: data.price, salePrice: data.salePrice, stock: data.stock, variants }),
    costPrice: data.costPrice,
    isActive: data.isActive,
    isFeatured: data.isFeatured,
    isArchived: false,
    attributes: data.attributes,
    specifications: data.specifications,
    optionGroups: data.optionGroups,
    variants,
    seo: { title: data.seo.title, description: data.seo.description },
  };
  try {
    return await toDTO(await insertProduct(fields), false);
  } catch (error) {
    mapDuplicate(error);
  }
}

/** Partial update; only fields present in the input are changed. Pricing is re-derived from the merged state. */
export async function updateProduct(id: string, input: unknown): Promise<ProductDTO> {
  const productId = parseId(id);
  const parsed = parseOrThrow(productUpdateSchema, input);
  const data = pickProvided(parsed, input);
  const first = await findProductById(productId);
  if (!first) throw notFound("Product");
  if (data.categoryId !== undefined) await assertCategoryExists(data.categoryId);

  // Optimistic concurrency: re-read and retry if a checkout touched the product
  // between our read and write, so stock deltas are always applied to fresh values.
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = attempt === 0 ? first : await findProductById(productId);
    if (!existing) throw notFound("Product");
    const updated = await applyProductUpdate(productId, data, existing, attempt === 0);
    if (updated) return toDTO(updated, false);
  }
  throw conflict("This product was updated by another request. Please reload and try again.");
}

/** Resolve the stock to store: a delta against the form's baseline when provided, else the absolute value. */
function resolveStock(submitted: number, baseline: number | undefined, current: number, label: string): number {
  if (baseline === undefined) return submitted;
  const next = current + (submitted - baseline);
  if (next < 0) {
    throw conflict(
      `${label} changed while you were editing (now ${current} in stock). Please reload the product and try again.`,
      { field: "stock" },
    );
  }
  return next;
}

async function applyProductUpdate(
  productId: string,
  data: Partial<z.output<typeof productUpdateSchema>>,
  existing: ProductDoc,
  validate: boolean,
): Promise<ProductDoc | null> {
  const baseline = data.stockBaseline;
  const currentVariantStock = new Map((existing.variants ?? []).map((v) => [v.sku, v.stock]));
  const taken = new Set([existing.sku, ...(existing.variants ?? []).map((v) => v.sku)]);
  const optionGroups: OptionGroups = data.optionGroups ?? existing.optionGroups ?? [];
  if (validate && (data.optionGroups !== undefined || data.variants !== undefined)) {
    assertOptionsConsistent(optionGroups, data.variants ?? (existing.variants ?? []).map((v) => ({ ...v, options: v.options ?? [] })));
  }
  const variants =
    data.variants !== undefined
      ? (await toVariantFields(data.variants, taken)).map((v) => {
          const current = currentVariantStock.get(v.sku);
          const base = baseline?.variants[v.sku];
          return current === undefined ? v : { ...v, stock: resolveStock(v.stock, base, current, `Stock for "${v.name}"`) };
        })
      : (existing.variants ?? []).map((v) => ({ ...v, costPrice: v.costPrice ?? null, options: v.options ?? [] }));
  const sku = data.sku ?? existing.sku;
  if (validate && (data.sku !== undefined || data.variants !== undefined)) {
    await assertSkusAvailable(sku, variants.map((v) => v.sku), productId);
  }

  const price = data.price ?? existing.price;
  const salePrice = "salePrice" in data ? (data.salePrice ?? null) : (existing.salePrice ?? null);
  if (variants.length === 0 && salePrice !== null && salePrice >= price) {
    throw fieldError("salePrice", "Sale price must be lower than price");
  }

  if (
    validate &&
    data.slug !== undefined &&
    data.slug !== existing.slug &&
    (await productExists({ slug: data.slug, _id: { $ne: productId } }))
  ) {
    throw conflict("A product with this slug already exists", { field: "slug" });
  }

  // Only rewrite stock/pricing when the admin edited them, so an unrelated edit
  // (e.g. description) never overwrites stock decremented by a concurrent checkout.
  const pricingTouched = data.price !== undefined || "salePrice" in data || data.stock !== undefined || data.variants !== undefined;
  const stock =
    data.stock !== undefined ? resolveStock(data.stock, baseline?.stock, existing.stock, "Stock") : existing.stock;
  const fields: Partial<ProductFields> = pricingTouched
    ? { ...derivePricing({ price, salePrice, stock, variants }), variants }
    : {};
  if (data.name !== undefined) fields.name = data.name;
  if (data.slug !== undefined) fields.slug = data.slug;
  if (data.sku !== undefined) fields.sku = data.sku;
  if ("costPrice" in data) fields.costPrice = data.costPrice ?? null;
  if (data.categoryId !== undefined) fields.categoryId = data.categoryId as unknown as Types.ObjectId;
  if (data.shortDescription !== undefined) fields.shortDescription = data.shortDescription;
  if (data.description !== undefined) fields.description = data.description;
  if (data.images !== undefined) fields.images = data.images.map((i) => ({ url: i.url, alt: i.alt }));
  if (data.isActive !== undefined) fields.isActive = data.isActive;
  if (data.isFeatured !== undefined) fields.isFeatured = data.isFeatured;
  if (data.attributes !== undefined) fields.attributes = data.attributes;
  if (data.specifications !== undefined) fields.specifications = data.specifications;
  if (data.optionGroups !== undefined) fields.optionGroups = data.optionGroups;
  if (data.seo !== undefined) fields.seo = { title: data.seo.title, description: data.seo.description };

  try {
    // null ⇒ the product changed since `existing` was read; the caller retries.
    return await updateProductById(productId, fields, existing.updatedAt);
  } catch (error) {
    mapDuplicate(error);
  }
}

/** Toggle publish / featured / archived flags. Archiving always unpublishes. */
export async function setProductStatus(id: string, input: unknown): Promise<ProductDTO> {
  const productId = parseId(id);
  const data = parseOrThrow(productStatusSchema, input);
  const fields: Partial<ProductFields> = {};
  if (data.isActive !== undefined) fields.isActive = data.isActive;
  if (data.isFeatured !== undefined) fields.isFeatured = data.isFeatured;
  if (data.isArchived !== undefined) fields.isArchived = data.isArchived;
  if (data.isArchived === true) fields.isActive = false;
  if (Object.keys(fields).length === 0) {
    throw new AppError("VALIDATION_ERROR", "Nothing to update");
  }
  const updated = await updateProductById(productId, fields);
  if (!updated) throw notFound("Product");
  return toDTO(updated, false);
}

/**
 * Hard-delete a product that has never been ordered. Products referenced by
 * orders are archived and unpublished instead so order history stays intact.
 */
export async function deleteProduct(id: string): Promise<{ deleted: boolean; archived: boolean }> {
  const productId = parseId(id);
  const existing = await findProductById(productId);
  if (!existing) throw notFound("Product");
  if (await orderExistsForProduct(productId)) {
    await updateProductById(productId, { isArchived: true, isActive: false, isFeatured: false });
    return { deleted: false, archived: true };
  }
  await deleteProductById(productId);
  return { deleted: true, archived: false };
}
