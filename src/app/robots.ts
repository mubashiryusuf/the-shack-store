import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: {
      userAgent: "*",
      // Uploaded product/service images live under /api/v1/media and should be indexable.
      allow: ["/", "/api/v1/media/"],
      disallow: ["/admin", "/api", "/my-order", "/order", "/cart", "/checkout", "/order-success", "/account", "/track-order"],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
