import { notFound } from "next/navigation";
import { GuideBreadcrumb, JsonLd, PublicInfo } from "@/components/PublicInfo";
import { absolute, publicMetadata } from "@/lib/discovery";
import { publishedGuides } from "@/lib/guides";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

async function lookup({ params }: Props) {
  const { slug } = await params;
  const guides = publishedGuides();
  const index = guides.findIndex(g => g.slug === slug);
  if (index < 0) notFound();
  return { guide: guides[index], next: guides[(index + 1) % guides.length], path: "/guides/" + slug };
}

export async function generateMetadata(props: Props) {
  const { guide, path } = await lookup(props);
  return publicMetadata(path, guide.title + " | BlinkBox", guide.description);
}

export default async function GuidePage(props: Props) {
  const { guide, path, next } = await lookup(props);
  return <PublicInfo title={guide.title} intro={guide.description}>
    <GuideBreadcrumb title={guide.title} path={path} />
    <JsonLd data={{ "@type": "Article", headline: guide.title, description: guide.description,
      mainEntityOfPage: absolute(path), image: absolute("/share-image"),
      author: { "@type": "Organization", name: "BlinkBox", url: absolute("/about") }
    }} />
    <article className="card">
      {guide.sections.map(([heading, body]) => <section key={heading}><h2>{heading}</h2><p>{body}</p></section>)}
    </article>
    <p className="section-band">Read next · <a href={"/guides/" + next.slug}>{next.title}</a></p>
  </PublicInfo>;
}
