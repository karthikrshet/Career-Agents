import type { MetadataRoute } from "next";
import { siteUrl } from "@/server/config";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: ["/", "/api/v1/"], disallow: ["/api/", "/login"] }, sitemap: `${siteUrl()}/sitemap.xml` };
}
