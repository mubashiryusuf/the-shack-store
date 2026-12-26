import type { Metadata } from "next";
import { BUSINESS } from "@/content/business";

/** Site-wide share image (src/app/opengraph-image.jpg, 1200×630). */
export const DEFAULT_OG_IMAGE = {
  url: "/opengraph-image.jpg",
  width: 1200,
  height: 630,
  alt: `${BUSINESS.name}, come hungry, leave happy. Park View City, Lahore`,
};

type OgImage = { url: string; alt?: string; width?: number; height?: number };

/**
 * Per-page metadata with a matching canonical, og:url, og:title and twitter tags.
 * Next.js merges metadata shallowly, so a page that sets `openGraph` replaces the
 * root one entirely; this keeps siteName, locale and a share image on every page.
 *
 * `images: null` leaves og:image to a file-based opengraph-image in the route.
 */
export function pageMetadata({
  title,
  description,
  path,
  images,
  absoluteTitle = false,
  robots,
}: {
  title: string;
  description: string;
  /** Site-relative path, e.g. "/about". */
  path: string;
  images?: OgImage[] | null;
  /** True when `title` already includes the brand (skips the "| The Shack" template). */
  absoluteTitle?: boolean;
  robots?: Metadata["robots"];
}): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} | ${BUSINESS.name}`;
  const ogImages = images === null ? undefined : images && images.length > 0 ? images : [DEFAULT_OG_IMAGE];
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: BUSINESS.name,
      locale: "en_PK",
      title: fullTitle,
      description,
      url: path,
      ...(ogImages ? { images: ogImages } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      ...(ogImages ? { images: ogImages.map((i) => i.url) } : {}),
    },
    ...(robots ? { robots } : {}),
  };
}
