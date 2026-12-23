import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site-url";

/** Served at /robots.txt: tells search engines where the sitemap is. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${getSiteUrl()}/sitemap.xml`,
  };
}
