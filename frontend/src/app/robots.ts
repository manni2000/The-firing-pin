import type { MetadataRoute } from "next";
import { allowIndexing, siteUrl } from "@/lib/seo";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: allowIndexing ? "/" : undefined,
      // Let crawlers see private-page noindex tags; robots rules are not access controls.
      disallow: allowIndexing ? ["/api/"] : ["/"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
