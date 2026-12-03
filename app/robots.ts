import type { MetadataRoute } from "next";
import { site } from "@/lib/server";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/academy/",
        disallow: [
          "/academy/admin",
          "/academy/api",
          "/academy/login",
          "/academy/register",
          "/academy/assessment/login",
          "/academy/assessment/take/",
          "/academy/assessment/result/",
          "/academy/teacher",
        ],
      },
    ],
    sitemap: new URL("sitemap.xml", site()).toString(),
  };
}
