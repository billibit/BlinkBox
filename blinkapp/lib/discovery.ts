import type { Metadata } from "next";

export const origin = "https://www.blinkboxai.com";
export const publicSite = process.env.VERCEL_ENV === "production";
export const absolute = (path: string) => new URL(path, origin).href;

export function publicMetadata(path: string, title: string, description: string): Metadata {
  const url = absolute(path);
  const image = { url: absolute("/share-image"), width: 1200, height: 630, alt: "BlinkBox AI surprise gifting" };
  return {
    title: { absolute: title }, description,
    alternates: { canonical: url },
    robots: { index: publicSite, follow: publicSite },
    openGraph: { type: "website", siteName: "BlinkBox", title, description, url, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] }
  };
}
