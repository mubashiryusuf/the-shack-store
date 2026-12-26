import { revalidateTag } from "next/cache";

/** Storefront data kept between visits (see `(store)/_lib/queries.ts`). */
export type StoreTag = "menu" | "settings";

/**
 * Makes the storefront read `tag` from the database again on the next visit. Call it from admin
 * routes after a save. The save itself has worked by then, so a cache problem is only logged; the
 * copy also expires by itself after a few minutes.
 */
export function refreshStore(tag: StoreTag): void {
  try {
    revalidateTag(tag, { expire: 0 });
  } catch (error) {
    if (process.env.NODE_ENV !== "test") console.error(`[store] could not refresh ${tag}`, error);
  }
}
