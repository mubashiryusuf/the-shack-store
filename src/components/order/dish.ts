import { dishPhoto } from "@/content/food";
import { effectivePrice, type ProductDTO } from "@/modules/products/product.types";
import { basketKey, type Basket } from "./basket-key";

/** A dish as the ordering screens need it. Safe on the server and in the browser. */
export interface OrderDish {
  id: string;
  section: string;
  name: string;
  description: string;
  /** The lowest price when there are options. */
  price: number;
  image: string | null;
  soldOut: boolean;
  /** Sizes or flavours. Empty when there is nothing to choose. */
  options: { sku: string; name: string; price: number; soldOut: boolean }[];
}

export function toOrderDish(d: ProductDTO): OrderDish {
  const options = d.variants.filter((v) => v.isActive).map((v) => ({ sku: v.sku, name: v.name, price: effectivePrice(v), soldOut: v.stock <= 0 }));
  return { id: d.id, section: d.category?.slug ?? "", name: d.name, description: d.shortDescription, price: options.length ? Math.min(...options.map((o) => o.price)) : effectivePrice(d), image: dishPhoto(d), soldOut: d.stock <= 0, options };
}

export interface OrderLine {
  key: string;
  id: string;
  option?: string;
  name: string;
  price: number;
  image: string | null;
  soldOut: boolean;
  section: string;
  description: string;
  qty: number;
}

/** The basket matched against the menu. `missing` are picks the menu no longer has. */
export function orderLines(dishes: OrderDish[], basket: Basket | null): { lines: OrderLine[]; missing: string[] } {
  if (!basket) return { lines: [], missing: [] };
  const all = dishes.flatMap(({ options, ...d }): Omit<OrderLine, "qty">[] =>
    options.length === 0 ? [{ ...d, key: d.id }] : options.map((o) => ({ ...d, key: basketKey(d.id, o.sku), option: o.sku, name: `${d.name}, ${o.name}`, price: o.price, soldOut: d.soldOut || o.soldOut })),
  );
  const lines = all.filter((l) => basket.items[l.key]).map((l) => ({ ...l, qty: basket.items[l.key] }));
  return { lines, missing: Object.keys(basket.items).filter((key) => !all.some((l) => l.key === key)) };
}
