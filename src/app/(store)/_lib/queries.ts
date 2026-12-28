/**
 * Request-scoped (React cache) wrappers around storefront services so that
 * layouts, generateMetadata and pages share one DB call per request.
 * The menu and settings are also kept between requests, so most visits don't wait for the
 * database at all. Admin saves clear them at once (`refreshStore`); changes made straight in
 * the database show within five minutes. Pickup times are always read live.
 * Server-only: for Server Components in (store), and the admin's new-order page, which sells the same menu.
 */
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { storeInfo, type StoreInfo } from "@/content/store-info";
import type { StoreTag } from "@/lib/store-cache";
import { getSettings } from "@/modules/settings/settings.service";
import { listPublicCategories } from "@/modules/categories/category.service";
import { listPublicProducts } from "@/modules/products/product.service";
import { getPickupDays } from "@/modules/pickups/pickup.service";
import type { PickupDay } from "@/modules/pickups/pickup.types";
import type { ProductDTO } from "@/modules/products/product.types";
import { DEFAULT_SETTINGS, type SiteSettingsDTO } from "@/modules/settings/settings.types";

const keep = <T,>(tag: StoreTag, load: () => Promise<T>) => unstable_cache(load, [`store-${tag}`], { tags: [tag], revalidate: 300 });

const keptSettings = keep("settings", getSettings);

/** Settings for chrome (header/footer). Falls back to defaults so navigation still renders if the DB is unreachable. */
export const loadChromeSettings = cache(async (): Promise<SiteSettingsDTO> => {
  try {
    return await keptSettings();
  } catch (error) {
    console.error("[store] failed to load settings", error);
    return { ...DEFAULT_SETTINGS, updatedAt: null };
  }
});

/** Phone, address, map and opening hours from Admin → Settings. */
export const loadStoreInfo = async (): Promise<StoreInfo> => storeInfo(await loadChromeSettings());

export interface MenuSectionView {
  id: string;
  name: string;
  slug: string;
  description: string;
  /** Google title and description from the admin; empty = src/content/section-seo.ts. */
  seo?: { title: string; description: string };
  dishes: ProductDTO[];
}

const keptMenu = keep("menu", async (): Promise<MenuSectionView[]> => {
  const [categories, first] = await Promise.all([listPublicCategories(), listPublicProducts({ limit: 48 })]);
  const dishes = [...first.items];
  for (let page = 2; page <= first.totalPages; page++) dishes.push(...(await listPublicProducts({ limit: 48, page })).items);
  return categories
    .map((c) => ({ id: c.id, name: c.name, slug: c.slug, description: c.description, seo: c.seo, dishes: dishes.filter((d) => d.category?.id === c.id) }))
    .filter((s) => s.dishes.length > 0);
});

/** The whole published menu, grouped by section in the admin's order. Empty sections are left out. */
export const loadMenu = cache((): Promise<MenuSectionView[]> => keptMenu());

/** Dishes marked as featured in the admin, in menu order, for the homepage wheel. Empty when the database is unreachable, so the homepage still works. */
export const loadFavourites = cache(async (): Promise<ProductDTO[]> => {
  try {
    return (await loadMenu()).flatMap((s) => s.dishes.filter((d) => d.isFeatured)).slice(0, 12);
  } catch (error) {
    console.error("[store] failed to load favourites", error);
    return [];
  }
});

/** Pickup times still open. Empty when the database is unreachable; the page then says to call. */
export const loadPickupDays = cache(async (): Promise<PickupDay[]> => {
  try {
    return await getPickupDays();
  } catch (error) {
    console.error("[store] failed to load pickup times", error);
    return [];
  }
});

/** Section names for the footer. Empty when the database is unreachable. */
export const loadMenuSections = cache(async (): Promise<{ slug: string; name: string }[]> => {
  try {
    return (await loadMenu()).map(({ slug, name }) => ({ slug, name }));
  } catch (error) {
    console.error("[store] failed to load menu sections", error);
    return [];
  }
});

/** Everything in the Deals section. Empty when the database is unreachable or there is no such section. */
export const loadDeals = cache(async (): Promise<ProductDTO[]> => {
  try {
    return (await loadMenu()).find((s) => s.slug === "deals")?.dishes ?? [];
  } catch (error) {
    console.error("[store] failed to load deals", error);
    return [];
  }
});
