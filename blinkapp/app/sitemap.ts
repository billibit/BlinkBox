import type { MetadataRoute } from "next";
import { absolute, publicSite } from "@/lib/discovery";
import { publishedGuides } from "@/lib/guides";

export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  if (!publicSite) return [];
  const pages = ["/", "/how-it-works", "/about", "/faq", "/terms", "/guides"];
  return [...pages, ...publishedGuides().map(g => "/guides/" + g.slug)].map(path => ({ url: absolute(path) }));
}
