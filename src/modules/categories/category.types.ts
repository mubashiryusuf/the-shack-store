import type { Seo } from "@/types/common";

/** Serialized category returned by services and the API. */
export interface CategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  isActive: boolean;
  sortOrder: number;
  seo: Seo;
  /** Suggested attribute labels for products in this category (e.g. "Spice level"). */
  attributeTemplate: string[];
  productCount?: number;
  createdAt: string;
  updatedAt: string;
}
