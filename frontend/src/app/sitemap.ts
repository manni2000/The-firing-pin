import type { MetadataRoute } from "next";
import { allowIndexing, publicPages, siteUrl } from "@/lib/seo";
export default function sitemap(): MetadataRoute.Sitemap {
  if (!allowIndexing) return [];
  return Object.keys(publicPages).map((path) => ({
    url: new URL(path, siteUrl).toString(),
  }));
}
