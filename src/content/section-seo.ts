/**
 * Search titles and intros for the menu section pages (/menu/burgers …), keyed by section slug.
 * Written around what people type: dish + "Park View City" + "Lahore". Sections added later in
 * Admin → Menu sections get the general wording in `sectionSeo`.
 */
interface SectionSeo {
  /** Browser and Google title; " | The Shack" is added. */
  title: string;
  /** Google description. Also the intro on the page. */
  description: string;
}

const SEO: Record<string, SectionSeo> = {
  specials: { title: "Habibi Burgers and Fish and Chips in Park View City", description: "Habibi burgers, fish burgers and crispy fish and chips in Park View City, Lahore. The Shack's newest specials, with prices." },
  deals: { title: "Burger and Pizza Deals in Park View City, Lahore", description: "Pizza, zinger burger and family deals in Park View City, Lahore, from combos for one to feasts for the whole family." },
  burgers: { title: "Burgers in Park View City, Lahore: Zinger, Beef Smash", description: "Zinger, beef smash, grilled chicken, fillet and shami burgers in Park View City, Lahore. See prices and order on WhatsApp." },
  "regular-pizza": { title: "Pizza in Park View City, Lahore: Tikka, Fajita, Supreme", description: "Chicken tikka, fajita, supreme and cheese pizza in Park View City, Lahore. Small, medium and large, with prices." },
  "special-pizza": { title: "Special Pizza in Park View City, Lahore", description: "Loaded pizzas in Park View City, Lahore: peri peri, pepperoni, crown crust and more in medium and large, with prices." },
  shawarmas: { title: "Shawarma in Park View City, Lahore", description: "Chicken, grilled and zinger shawarma and shawarma platters in Park View City, Lahore. See prices and order on WhatsApp." },
  wings: { title: "Chicken Wings in Park View City, Lahore", description: "Crispy chicken wings, plain or tossed in sauce, in Park View City, Lahore. See prices and order on WhatsApp." },
  tenders: { title: "Chicken Tenders in Park View City, Lahore", description: "Crispy chicken tenders in Park View City, Lahore, four pieces in every order. See prices and order on WhatsApp." },
  nuggets: { title: "Chicken Nuggets in Park View City, Lahore", description: "Crispy chicken nuggets in Park View City, Lahore. See prices and order on WhatsApp." },
  wraps: { title: "Chicken Wraps in Park View City, Lahore", description: "Chicken wraps made to order in Park View City, Lahore. See prices and order on WhatsApp." },
  sandwiches: { title: "Sandwiches in Park View City, Lahore", description: "Chicken tikka, fajita and club sandwiches in Park View City, Lahore. See prices and order on WhatsApp." },
  pastas: { title: "Pasta in Park View City, Lahore", description: "Creamy, saucy pasta to take away in Park View City, Lahore. See prices and order on WhatsApp." },
  fries: { title: "Fries and Loaded Fries in Park View City, Lahore", description: "Salted, masala, curly and loaded fries in Park View City, Lahore. See prices and order on WhatsApp." },
};

export function sectionSeo(section: { slug: string; name: string }): SectionSeo {
  return SEO[section.slug] ?? { title: `${section.name} in Park View City, Lahore`, description: `${section.name} at The Shack, Park View City, Lahore. See prices and order on WhatsApp.` };
}
