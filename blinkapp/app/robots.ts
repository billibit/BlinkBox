import type { MetadataRoute } from "next";
import { absolute, publicSite } from "@/lib/discovery";

export default function robots(): MetadataRoute.Robots {
  if (!publicSite) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/payment/"] },
    sitemap: absolute("/sitemap.xml")
  };
}
