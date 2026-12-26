import { BUSINESS, HOURS_CONFIRMED, OPENING_HOURS_SCHEMA, TEL_HREF } from "@/content/business";
import { siteUrl } from "@/lib/env";

/** Renders schema.org data as a JSON-LD script (escaped so it can't close the tag). */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** `social`: profile URLs from Admin → Settings. */
export function restaurantJsonLd(social: (string | undefined)[] = []) {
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
    telephone: TEL_HREF.replace("tel:", ""),
    address: { "@type": "PostalAddress", streetAddress: BUSINESS.address, addressLocality: BUSINESS.city, addressCountry: "PK" },
    geo: { "@type": "GeoCoordinates", latitude: BUSINESS.geo.lat, longitude: BUSINESS.geo.lng },
    hasMap: BUSINESS.mapsUrl,
    servesCuisine: ["Burgers", "Fast food", "Pizza"],
    menu: `${base}/menu`,
    acceptsReservations: false,
    potentialAction: { "@type": "OrderAction", target: `${base}/menu`, deliveryMethod: "http://purl.org/goodrelations/v1#DeliveryModePickUp" },
    // Never tell search engines hours the restaurant hasn't confirmed.
    ...(HOURS_CONFIRMED ? { openingHoursSpecification: OPENING_HOURS_SCHEMA } : {}),
    ...(sameAs.length ? { sameAs: [...new Set(sameAs)] } : {}),
  };
}
