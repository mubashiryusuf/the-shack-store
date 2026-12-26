import type { ProductOptionGroup, ProductVariant } from "@/modules/products/product.types";
import { effectivePrice } from "@/modules/products/product.types";

/** Option groups + variants in a uniform shape (every variant has one value per group). */
export interface NormalizedOptions {
  groups: ProductOptionGroup[];
  variants: ProductVariant[];
}

/**
 * Products created before option groups existed have a flat list of variants;
 * treat them as a single group (e.g. "Size") so the storefront renders them the same way.
 */
export function normalizeOptions(
  optionGroups: ProductOptionGroup[],
  variants: ProductVariant[],
  fallbackLabel = "Option",
  notes: Record<string, string> = {},
): NormalizedOptions {
  // Option groups without any combinations can't be bought: show the product's single price instead.
  if (variants.length === 0) return { groups: [], variants: [] };
  if (optionGroups.length > 0) return { groups: optionGroups, variants };
  const name = fallbackLabel;
  return {
    groups: [{ name, values: variants.map((v) => ({ label: v.name, description: notes[v.sku] ?? "" })) }],
    variants: variants.map((v) => ({ ...v, options: [{ group: name, value: v.name }] })),
  };
}

export type Selection = Record<string, string>;

export function selectionOf(v: ProductVariant): Selection {
  return Object.fromEntries(v.options.map((o) => [o.group, o.value]));
}

export function findVariant(variants: ProductVariant[], selection: Selection): ProductVariant | null {
  return variants.find((v) => v.options.every((o) => selection[o.group] === o.value)) ?? null;
}

/** Best starting selection: the first combination in stock, else the first one. */
export function initialSelection(variants: ProductVariant[]): Selection {
  const start = variants.find((v) => v.isActive && v.stock > 0) ?? variants[0];
  return start ? selectionOf(start) : {};
}

/**
 * Selecting a value keeps the other choices when that combination exists;
 * otherwise it jumps to the first available combination that has the value.
 */
export function selectValue(variants: ProductVariant[], selection: Selection, group: string, value: string): Selection {
  const wanted = { ...selection, [group]: value };
  if (findVariant(variants, wanted)) return wanted;
  const withValue = variants.filter((v) => v.options.some((o) => o.group === group && o.value === value));
  const best = withValue.find((v) => v.isActive && v.stock > 0) ?? withValue[0];
  return best ? selectionOf(best) : wanted;
}

/** Can this value be bought together with the customer's other current choices? */
export function isValueAvailable(variants: ProductVariant[], selection: Selection, group: string, value: string): boolean {
  const v = findVariant(variants, { ...selection, [group]: value });
  return Boolean(v && v.isActive && v.stock > 0);
}

/** Lowest selling price across combinations that include this value (for "from Rs …" hints). */
export function lowestPriceFor(variants: ProductVariant[], group: string, value: string): number | null {
  const prices = variants
    .filter((v) => v.isActive && v.options.some((o) => o.group === group && o.value === value))
    .map((v) => effectivePrice(v));
  return prices.length > 0 ? Math.min(...prices) : null;
}

/** "4 sizes · 2 packages" for product cards. */
export function optionsSummary(groups: ProductOptionGroup[]): string {
  return groups
    .map((g) => {
      const n = g.values.length;
      const word = g.name.toLowerCase();
      return `${n} ${n === 1 || word.endsWith("s") ? word : `${word}s`}`;
    })
    .join(" · ");
}

/**
 * Starting price for product cards: the cheapest active option (or the product's
 * own price) and that same option's original price when it is discounted, so the
 * card's price, strike-through and discount badge always agree.
 */
export function startingPrice(
  variants: ProductVariant[],
  price: number,
  salePrice: number | null,
): { current: number; original: number | null; discount: number } {
  const active = variants.filter((v) => v.isActive);
  const cheapest = active.length > 0 ? active.reduce((a, b) => (effectivePrice(b) < effectivePrice(a) ? b : a)) : null;
  const current = cheapest ? effectivePrice(cheapest) : effectivePrice({ price, salePrice });
  const base = cheapest ? cheapest.price : price;
  const original = base > current ? base : null;
  return { current, original, discount: original ? Math.round(((original - current) / original) * 100) : 0 };
}
