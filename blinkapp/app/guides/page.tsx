import { PublicInfo, JsonLd } from "@/components/PublicInfo";
import { absolute, publicMetadata } from "@/lib/discovery";
import { publishedGuides } from "@/lib/guides";

export const dynamic = "force-dynamic";
const intro = "Explore gift ideas, write a more useful profile and choose spending limits that fit your routine.";
export const metadata = publicMetadata("/guides", "AI Gift Guides and Self-Gifting Ideas | BlinkBox", intro);

export default function Guides() {
  const guides = publishedGuides();
  return (
    <PublicInfo title="Gift guides" intro={intro}>
      <JsonLd data={{ "@type": "ItemList", itemListElement: guides.map((g, i) => ({
        "@type": "ListItem", position: i + 1, name: g.title, url: absolute("/guides/" + g.slug)
      })) }} />
      <ul className="guide-list">
        {guides.map(g => <li className="card" key={g.slug}>
          <h2><a href={"/guides/" + g.slug}>{g.title}</a></h2>
          <p>{g.description}</p>
        </li>)}
      </ul>
    </PublicInfo>
  );
}
