import { absolute } from "@/lib/discovery";

export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{
    __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c")
  }} />;
}

export function PublicInfo({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <main className="page info-page">
      <a className="info-home" href="/">BlinkBox</a>
      <h1>{title}</h1>
      <p className="lede">{intro}</p>
      {children}
      <div className="actions section-band">
        <a className="button" href="/">Visit BlinkBox</a>
        <a className="button secondary" href="/guides">Gift guides</a>
      </div>
    </main>
  );
}

export function GuideBreadcrumb({ title, path }: { title: string; path: string }) {
  return <JsonLd data={{ "@type": "BreadcrumbList", itemListElement:
    [["Home", "/"], ["Gift guides", "/guides"], [title, path]].map(([name, url], i) =>
      ({ "@type": "ListItem", position: i + 1, name, item: absolute(url) }))
  }} />;
}
