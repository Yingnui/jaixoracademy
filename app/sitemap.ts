import type { MetadataRoute } from "next";
import { site } from "@/lib/server";
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = site();
  return ["/", "/programs", "/assessment", "/pricing", "/founder", "/contact"].map((path) => ({
    url: new URL(path.replace(/^\/+/, ""), origin).toString(),
    changeFrequency: "monthly",
    priority: path === "/" ? 1 : 0.6,
  }));
}
