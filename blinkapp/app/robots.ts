import type { MetadataRoute } from "next";
// Staging and the not-yet-launched production site are intentionally not indexed.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
