import type { OrderDish } from "./dish";

type Searchable = Pick<OrderDish, "name" | "description" | "section" | "options">;

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * Dishes that contain every word typed, in the name, section, description or a size. Best first:
 * names that start with the search, then names that contain it, then the rest in menu order.
 */
export function searchDishes<T extends Searchable>(dishes: T[], query: string): T[] {
  const q = plain(query);
  if (!q) return [];
  const words = q.split(" ");
  const rank = (d: T): number => {
    const name = plain(d.name);
    const all = ` ${name} ${plain(d.section)} ${plain(d.description)} ${d.options.map((o) => plain(o.name)).join(" ")}`;
    // Each word has to start a word, so "ham" doesn't find "Shami".
    if (!words.every((w) => all.includes(` ${w}`))) return -1;
    if (name.startsWith(q)) return 0;
    return words.every((w) => ` ${name}`.includes(` ${w}`)) ? 1 : 2;
  };
  return dishes
    .map((dish, i) => ({ dish, i, rank: rank(dish) }))
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map((x) => x.dish);
}
