import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

/**
 * Nothing is blocked here on purpose. A blocked address can still be listed by
 * a search engine, because it never sees the "noindex" that private and
 * personal pages, filtered lists and previews send. Access is decided elsewhere.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
