import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
import { loadMenuSections } from "./(store)/_lib/queries";

/** Made on request, so sections added in the admin are included without a new build. */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/menu`, changeFrequency: "weekly", priority: 0.9 },
    ...(await loadMenuSections()).map((s) => ({ url: `${base}/menu/${s.slug}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    { url: `${base}/contact`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
