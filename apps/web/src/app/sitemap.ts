import type { MetadataRoute } from "next";
import { APP_ROUTES } from "@/lib/nav";
import { siteUrl } from "@/server/config";

export default function sitemap(): MetadataRoute.Sitemap {
  const priority = (path: string) => (path === "" ? 1 : ["/resume", "/jobs", "/marketplace"].includes(path) ? 0.9 : 0.6);
  return ["", "/docs", "/about", "/privacy", "/terms", ...APP_ROUTES.filter((path) => path !== "/settings")].map((path) => ({ url: `${siteUrl()}${path}`, priority: priority(path) }));
}
