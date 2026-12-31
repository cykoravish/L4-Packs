import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// Admin, account, download aur API Google mein nahi. /search yahan nahi: uska page khud noindex kehta hai, aur Google woh tabhi
// padh sakta hai jab page khol sake. Staging pe header khud noindex bhejta hai.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/download/", "/api/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
