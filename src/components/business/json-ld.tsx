import { BUSINESS, openingHoursSchema } from "@/content/business";
import type { StoreInfo } from "@/content/store-info";
import { dishPhoto } from "@/content/food";
import { siteUrl } from "@/lib/env";
import { effectivePrice, type ProductDTO } from "@/modules/products/product.types";

/** Renders schema.org data as a JSON-LD script (escaped so it can't close the tag). */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** `social`: profile URLs from Admin → Settings. */
export function restaurantJsonLd(info: StoreInfo, social: (string | undefined)[] = []) {
  const base = siteUrl();
  const sameAs = [BUSINESS.instagramUrl, BUSINESS.facebookUrl, ...social].filter((u): u is string => Boolean(u && /^https:\/\//.test(u)));
  return {
    "@context": "https://schema.org",
    "@type": "FastFoodRestaurant",
    "@id": `${base}/#restaurant`,
    name: BUSINESS.name,
    description: BUSINESS.description,
    url: `${base}/`,
    image: `${base}/opengraph-image.jpg`,
    telephone: info.telHref.replace("tel:", ""),
    address: { "@type": "PostalAddress", streetAddress: info.address.replace(new RegExp(`,?\\s*${BUSINESS.city}\\.?$`, "i"), ""), addressLocality: BUSINESS.city, addressRegion: "Punjab", addressCountry: "PK" },
    geo: { "@type": "GeoCoordinates", latitude: info.geo.lat, longitude: info.geo.lng },
    hasMap: BUSINESS.mapsUrl,
    servesCuisine: ["Burgers", "Fast food", "Pizza", "Shawarma", "Fried chicken"],
    menu: `${base}/menu`,
    acceptsReservations: false,
    currenciesAccepted: "PKR",
    potentialAction: { "@type": "OrderAction", target: `${base}/menu`, deliveryMethod: "http://purl.org/goodrelations/v1#DeliveryModePickUp" },
    // Never tell search engines hours the restaurant hasn't confirmed.
    ...(info.hoursConfirmed ? { openingHoursSpecification: openingHoursSchema(info.hours) } : {}),
    ...(sameAs.length ? { sameAs: [...new Set(sameAs)] } : {}),
  };
}

/** Tells Google the site's name for its results. */
export function websiteJsonLd() {
  const base = siteUrl();
  return { "@context": "https://schema.org", "@type": "WebSite", "@id": `${base}/#website`, name: BUSINESS.name, alternateName: `${BUSINESS.name} Lahore`, url: `${base}/`, publisher: { "@id": `${base}/#restaurant` } };
}

interface Section {
  slug: string;
  name: string;
  description: string;
  dishes: ProductDTO[];
}

/** Every dish with its price, as a schema.org Menu belonging to the restaurant. */
export function menuJsonLd(sections: Section[], path = "/menu") {
  const base = siteUrl();
  const offer = (price: number, name?: string) => ({ "@type": "Offer", ...(name ? { name } : {}), price, priceCurrency: "PKR" });
  return {
    "@context": "https://schema.org",
    "@type": "Menu",
    "@id": `${base}${path}#menu`,
    name: `${BUSINESS.name} menu`,
    url: `${base}${path}`,
    inLanguage: "en",
    provider: { "@id": `${base}/#restaurant` },
    hasMenuSection: sections.map((s) => ({
      "@type": "MenuSection",
      name: s.name,
      ...(s.description ? { description: s.description } : {}),
      url: `${base}/menu/${s.slug}`,
      hasMenuItem: s.dishes.map((d) => {
        const photo = dishPhoto(d);
        const sizes = d.variants.filter((v) => v.isActive);
        return {
          "@type": "MenuItem",
          name: d.name,
          ...(d.shortDescription ? { description: d.shortDescription } : {}),
          ...(photo ? { image: new URL(photo, `${base}/`).href } : {}),
          offers: sizes.length ? sizes.map((v) => offer(effectivePrice(v), v.name)) : offer(effectivePrice(d)),
        };
      }),
    })),
  };
}

/** Home → Menu → section, shown by Google above the page title. */
export function breadcrumbJsonLd(section: { slug: string; name: string }) {
  const base = siteUrl();
  const crumbs = [["Home", "/"], ["Menu", "/menu"], [section.name, `/menu/${section.slug}`]];
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${base}${path}` })) };
}
