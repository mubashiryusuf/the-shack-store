import type { Seo } from "@/types/common";

export interface ProductImage {
  url: string;
  alt: string;
}

/** Flexible, category-specific attribute, e.g. { label: "Concentration", value: "Eau de Parfum" }. */
export interface ProductAttribute {
  label: string;
  value: string;
}

export interface ProductSpecification {
  label: string;
  value: string;
}

/** Purchasable option (e.g. size or type) with its own price, cost and stock. `sku` is an internal ID generated automatically. */
export interface ProductVariant {
  /** e.g. "Large · Tikka" (generated from `options`). */
  name: string;
  /** The value chosen in each option group; empty for products without option groups. */
  options: VariantOption[]; // e.g. "Large"
  sku: string;
  price: number; // integer PKR
  salePrice: number | null;
  /** Admin only: unit cost. Always null in public responses. */
  costPrice: number | null;
  stock: number;
  isActive: boolean;
}

/** A choice such as "Size" or "Flavour". `description` explains a value (e.g. how many it serves). */
export interface ProductOptionGroup {
  name: string;
  values: { label: string; description: string }[];
}

export interface VariantOption {
  group: string;
  value: string;
}

export interface ProductCategoryRef {
  id: string;
  name: string;
  slug: string;
}

/** Serialized product returned by services and the API. */
export interface ProductDTO {
  id: string;
  name: string;
  slug: string;
  sku: string;
  category: ProductCategoryRef | null;
  shortDescription: string;
  description: string;
  images: ProductImage[];
  /** Base price. When variants exist this mirrors the cheapest active variant. */
  price: number;
  salePrice: number | null;
  /** Admin only: unit cost (products without variants). Always null in public responses. */
  costPrice: number | null;
  /** Total stock. When variants exist this is the sum of active variant stock. */
  stock: number;
  isActive: boolean;
  isFeatured: boolean;
  isArchived: boolean;
  attributes: ProductAttribute[];
  specifications: ProductSpecification[];
  optionGroups: ProductOptionGroup[];
  variants: ProductVariant[];
  seo: Seo;
  createdAt: string;
  updatedAt: string;
}

export type ProductSort = "newest" | "price_asc" | "price_desc";

export interface PublicProductQuery {
  search?: string;
  category?: string; // category slug
  minPrice?: number;
  maxPrice?: number;
  featured?: boolean;
  sort?: ProductSort;
  page?: number;
  limit?: number;
}

export interface AdminProductQuery {
  search?: string;
  categoryId?: string;
  status?: "active" | "inactive" | "archived" | "all";
  lowStock?: boolean;
  page?: number;
  limit?: number;
}

/** Effective selling price (sale price when valid, otherwise base price). */
export function effectivePrice(item: { price: number; salePrice: number | null }): number {
  return item.salePrice !== null && item.salePrice > 0 && item.salePrice < item.price ? item.salePrice : item.price;
}

export const LOW_STOCK_THRESHOLD = 5;
