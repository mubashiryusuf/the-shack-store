/**
 * The Shack's menu, copied from the printed menu and flyers supplied on 26 December 2026.
 *
 * `npm run seed:menu` loads it into the database once. After that dishes and prices are
 * managed in Admin → Menu items; editing this file does not change what is already loaded.
 */

export interface MenuChoice {
  label: string;
  /** Whole PKR. */
  price: number;
}

export interface MenuDish {
  sku: string;
  slug: string;
  name: string;
  description: string;
  /** Whole PKR. With `choices`, the lowest of them. */
  price: number;
  /** One thing the customer picks, e.g. a size, each with its own price. */
  choices?: { name: string; values: MenuChoice[] };
  /** Shown on the homepage dial. */
  featured?: boolean;
}

export interface MenuSection {
  slug: string;
  name: string;
  description: string;
  dishes: MenuDish[];
}

const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

type Extra = { description?: string; featured?: boolean };
type Row = [name: string, price: number | Record<string, number>, extra?: Extra];

/** `choice` names what the prices in a row's record depend on. */
function section(code: string, name: string, description: string, choice: string, rows: Row[]): MenuSection {
  return {
    slug: slugify(name),
    name,
    description,
    dishes: rows.map(([dish, price, extra], i) => {
      const values = typeof price === "number" ? [] : Object.entries(price).map(([label, p]) => ({ label, price: p }));
      return {
        sku: `${code}-${String(i + 1).padStart(2, "0")}`,
        slug: slugify(dish),
        name: dish,
        description: extra?.description ?? "",
        price: typeof price === "number" ? price : Math.min(...values.map((v) => v.price)),
        ...(values.length ? { choices: { name: choice, values } } : {}),
        ...(extra?.featured ? { featured: true } : {}),
      };
    }),
  };
}

const REGULAR = { Small: 550, Medium: 1150, Large: 1550 };
const SPECIAL = { Medium: 1350, Large: 1750 };
const deal = (description: string): Extra => ({ description });

export const MENU: MenuSection[] = [
  section("SPC", "Specials", "Habibi burgers and crispy fish, from our latest flyers.", "Size", [
    ["Habibi Burger Single", 400],
    ["Habibi Burger Duo", 650, { featured: true }],
    ["Habibi Nug and Chips", 650, { featured: true }],
    ["Fish and Chips", 1100, { description: "Crispy fish, golden fries." }],
    ["Fish Burger", 750, { description: "Crispy fish, a perfect bite.", featured: true }],
  ]),
  section("DEA", "Deals", "Pizza or pasta in your deal? Tell us the flavours in the note when you order.", "Main", [
    ["Kids Masti", { "Chicken patty burger": 475, "4 nuggets": 475 }, deal("Chicken patty burger or 4 nuggets, regular fries, 345ml soft drink")],
    ["Zinger Combo", 560, deal("Zinger burger, regular fries, 345ml soft drink")],
    ["Pizza and Pasta Combo", 1250, deal("Small regular pizza (any flavour), pasta (any flavour), 500ml soft drink")],
    ["Buddy Combo", 1050, deal("2 zinger burgers, 1 regular fries, 2 x 345ml soft drinks")],
    ["Pizza Duo", 2350, deal("2 medium regular pizzas, 1.5L soft drink")],
    ["Burger Bonanza", 2850, deal("2 zinger burgers, 1 fillet burger, 1 beef smash burger, 1 chicken burger, 2 regular fries, 1.5L soft drink")],
    ["Arabian Family Combo", 3400, deal("1 large regular pizza, 2 zinger burgers, 8 crispy wings, 2 regular fries, 1.5L soft drink")],
    ["Special Feast Deal", 6200, deal("2 large special pizzas, 2 medium special pizzas, 2 x 1.5L soft drinks")],
    ["Premium Pizza Feast", 4150, deal("2 large special pizzas, loaded fries, 1.5L soft drink")],
    ["Arabian Crunch Box", 2250, deal("10 Arabian nuggets, 8 crispy wings, loaded fries, 1.5L soft drink")],
    ["Ultimate Family Feast", 3000, deal("2 large regular pizzas, 1.5L soft drink")],
    ["Combo 4", 3150, deal("2 zinger burgers, 2 fillet burgers, 8 crispy wings, 2 regular fries, 1.5L soft drink")],
  ]),
  section("BUR", "Burgers", "", "Size", [
    ["Chicken Burger", 500],
    ["Shami Burger", 200],
    ["Zinger Burger", 400, { featured: true }],
    ["Signature Dunk Burger", 500],
    ["Fillet Burger", 500],
    ["Signature Fillet", 600],
    ["Grilled Chicken Burger", 600],
    ["Chicken Patty Burger", 250],
    ["Beef Smash Burger", 550, { featured: true }],
  ]),
  section("PZR", "Regular pizza", "Six flavours, three sizes.", "Size", [
    ["Tikka Pizza", REGULAR],
    ["Fajita Pizza", REGULAR],
    ["Supreme Pizza", REGULAR, { featured: true }],
    ["Cheese Lover Pizza", REGULAR],
    ["Malai Boti Pizza", REGULAR],
    ["Mexican Pizza", REGULAR],
  ]),
  section("PZS", "Special pizza", "Loaded, in medium and large.", "Size", [
    ["Shack Special Lasagna", SPECIAL],
    ["Shack-Fire Peri Peri", SPECIAL],
    ["Pepperoni Special", SPECIAL, { featured: true }],
    ["Crown Crust", SPECIAL],
  ]),
  section("SHW", "Shawarmas", "", "Chicken", [
    ["Chicken Shawarma", 349, { featured: true }],
    ["Grilled Shawarma", 399],
    ["Zinger Shawarma", 400],
    ["Shack Special Shawarma Platter", { Grill: 600, Tikka: 600 }],
  ]),
  section("WNG", "Wings", "", "Pieces", [
    ["Plain Wings", { "5 pieces": 425, "8 pieces": 650 }],
    ["Honey Glazed Wings", { "5 pieces": 500, "8 pieces": 750 }],
    ["Dynamite Wings", { "5 pieces": 500, "8 pieces": 750 }],
    ["Buffalo Wings", { "5 pieces": 500, "8 pieces": 750 }, { featured: true }],
  ]),
  section("TEN", "Tenders", "Four pieces in every order.", "Size", [
    ["Plain Chicken Tenders", 500, { featured: true }],
    ["Hot Honey Glazed Tenders", 600],
    ["Buffalo Tenders", 600],
    ["Dynamite Tenders", 600],
  ]),
  section("NUG", "Nuggets", "", "Pieces", [
    ["Chicken Nuggets", { "6 pieces": 400, "10 pieces": 650 }],
    ["Arabian Nuggets", { "6 pieces": 550, "10 pieces": 900 }],
  ]),
  section("WRP", "Wraps", "", "Size", [
    ["Fillet Wrap", 650],
    ["Arabian Nugget Wrap", 600],
  ]),
  section("SAN", "Sandwiches", "", "Size", [
    ["Chicken Club Sandwich", 600],
    ["Chicken Tikka Sandwich", 450],
    ["Chicken Fajita Sandwich", 450],
    ["Cold Sandwich", 300],
  ]),
  section("PAS", "Pastas", "", "Size", [
    ["Sizzling Hot Pasta", 700],
    ["Shack Special Pasta", 700, { featured: true }],
  ]),
  section("FRI", "Fries", "", "Size", [
    ["Salted Fries", 200],
    ["Masala Fries", 200],
    ["Curly Special Fries", 350],
    ["Loaded Fries", 700],
  ]),
  section("EXT", "Dips and extras", "", "Flavour", [
    ["Dip", { Ranch: 90, Chipotle: 90, "Honey mustard": 90, Jalapeño: 90, Garlic: 90 }],
    ["Extra Cheese on Pizza", { Small: 100, Medium: 150, Large: 200 }],
    ["Cheese Slice", 50],
    ["Extra Bread", 50],
  ]),
  section("DRK", "Drinks", "", "Size", [
    ["Soft Drink", { "345ml": 75, "500ml": 120, "1 litre": 150, "1.5 litre": 185 }],
    ["Mineral Water", { "500ml": 60, "1.5 litre": 120 }],
  ]),
];

/** Deals on the homepage until others are chosen in Admin → Homepage. */
export const HOME_DEALS = ["zinger-combo", "buddy-combo", "arabian-crunch-box", "burger-bonanza"];
