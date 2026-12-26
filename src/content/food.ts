/**
 * Photos by dish slug (sources in public/food/CREDITS.md). Most are stock photos standing in
 * until The Shack photographs its own food; the Habibi and fish ones are from its flyers.
 * A photo uploaded in Admin → Menu items always wins. `cut` has a transparent background
 * and is used for the homepage dial.
 */
export interface FoodPhoto {
  src: string;
  width: number;
  height: number;
}

const BEEF: FoodPhoto = { src: "/food/cut-beef-smash.webp", width: 1400, height: 1142 };
const PHOTOS: Record<string, string> = {
  "habibi-burger-single": "habibi-single",
  "habibi-burger-duo": "habibi-duo",
  "habibi-nug-and-chips": "habibi-nug-chips",
  "fish-and-chips": "fish-chips",
  "fish-burger": "fish-burger",
  "chicken-burger": "chicken-burger",
  "shami-burger": "shami-burger",
  "zinger-burger": "crispy-chicken-burger",
  "signature-dunk-burger": "double-smash-dripping",
  "fillet-burger": "fillet-burger",
  "signature-fillet": "chicken-burger-slaw",
  "grilled-chicken-burger": "grilled-chicken-burger",
  "chicken-patty-burger": "chicken-patty-burger",
  "beef-smash-burger": "beef-smash",
  "tikka-pizza": "pizza-tikka",
  "fajita-pizza": "pizza-fajita",
  "supreme-pizza": "pizza-special",
  "cheese-lover-pizza": "pizza-cheese",
  "malai-boti-pizza": "pizza-malai",
  "mexican-pizza": "pizza-mexican",
  "shack-special-lasagna": "pizza-lasagna",
  "shack-fire-peri-peri": "pizza-peri-peri",
  "pepperoni-special": "pizza-pepperoni",
  "crown-crust": "pizza-crown",
  "chicken-shawarma": "shawarma-chicken",
  "grilled-shawarma": "shawarma-grilled",
  "zinger-shawarma": "shawarma-zinger",
  "shack-special-shawarma-platter": "shawarma-platter",
  "plain-wings": "wings-plain",
  "honey-glazed-wings": "hot-wings",
  "dynamite-wings": "wings-dynamite",
  "buffalo-wings": "wings-buffalo",
  "plain-chicken-tenders": "chicken-tenders",
  "hot-honey-glazed-tenders": "tenders-honey",
  "buffalo-tenders": "tenders-buffalo",
  "dynamite-tenders": "tenders-dynamite",
  "chicken-nuggets": "nuggets",
  "arabian-nuggets": "nuggets-arabian",
  "fillet-wrap": "wrap-fillet",
  "arabian-nugget-wrap": "shawarma-chicken",
  "chicken-club-sandwich": "sandwich-club",
  "chicken-tikka-sandwich": "sandwich-tikka",
  "chicken-fajita-sandwich": "sandwich-fajita",
  "cold-sandwich": "sandwich-cold",
  "sizzling-hot-pasta": "pasta-sizzling",
  "shack-special-pasta": "pasta-special",
  "salted-fries": "plain-fries",
  "masala-fries": "fries-masala",
  "curly-special-fries": "fries-curly",
  "loaded-fries": "loaded-fries",
  // Deals: composed from the dishes in each one
  "kids-masti": "deal-kids-masti",
  "zinger-combo": "deal-zinger-combo",
  "pizza-and-pasta-combo": "deal-pizza-and-pasta-combo",
  "buddy-combo": "deal-buddy-combo",
  "pizza-duo": "deal-pizza-duo",
  "burger-bonanza": "deal-burger-bonanza",
  "arabian-family-combo": "deal-arabian-family-combo",
  "special-feast-deal": "deal-special-feast-deal",
  "premium-pizza-feast": "deal-premium-pizza-feast",
  "arabian-crunch-box": "deal-arabian-crunch-box",
  "ultimate-family-feast": "deal-ultimate-family-feast",
  "combo-4": "deal-combo-4",
  dip: "dips",
  "extra-cheese-on-pizza": "extra-cheese",
  "cheese-slice": "cheese-slice",
  "extra-bread": "extra-bread",
  "soft-drink": "cold-drink",
  "mineral-water": "water",
};

/** Transparent cutouts for the homepage. Habibi and fish are The Shack's own food. */
const CUTOUTS: Record<string, FoodPhoto> = {
  "beef-smash-burger": BEEF,
  "habibi-burger-duo": { src: "/food/cut-habibi-duo.webp", width: 653, height: 621 },
  "fish-burger": { src: "/food/cut-fish-burger.webp", width: 1339, height: 1024 },
  "supreme-pizza": { src: "/food/cut-pizza.webp", width: 1160, height: 1160 },
  "plain-chicken-tenders": { src: "/food/cut-tenders.webp", width: 1300, height: 782 },
  "habibi-nug-and-chips": { src: "/food/cut-habibi-nug-chips.webp", width: 1703, height: 560 },
  "zinger-burger": { src: "/food/cut-zinger.webp", width: 1200, height: 901 },
  "pepperoni-special": { src: "/food/cut-pepperoni.webp", width: 1020, height: 1020 },
  "chicken-shawarma": { src: "/food/cut-shawarma.webp", width: 1000, height: 620 },
  "buffalo-wings": { src: "/food/cut-wings.webp", width: 851, height: 804 },
  "shack-special-pasta": { src: "/food/cut-pasta.webp", width: 1000, height: 964 },
  // Homepage deals
  "zinger-combo": { src: "/food/cut-chicken-burger.webp", width: 1200, height: 875 },
  "buddy-combo": { src: "/food/cut-habibi-single.webp", width: 771, height: 592 },
  "arabian-crunch-box": { src: "/food/cut-tenders.webp", width: 1300, height: 782 },
  "burger-bonanza": BEEF,
};

type Dish = { slug: string; images: { url: string }[] };

export function dishPhoto(dish: Dish): string | null {
  return dish.images[0]?.url ?? (PHOTOS[dish.slug] ? `/food/${PHOTOS[dish.slug]}.webp` : null);
}

/** Transparent cutout, only while the dish still uses its built-in photo. */
export function dishCutout(dish: Dish): FoodPhoto | null {
  return dish.images.length > 0 ? null : (CUTOUTS[dish.slug] ?? null);
}

export const HERO_BURGER: FoodPhoto = { src: "/food/cut-double-smash.webp", width: 1400, height: 1017 };
