import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// Admin, account, download aur API Google mein nahi. Staging pe header khud noindex bhejta hai.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/download/", "/api/", "/search"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
