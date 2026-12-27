import { JsonLd, PublicInfo } from "@/components/PublicInfo";
import { absolute, publicMetadata } from "@/lib/discovery";

const intro = "BlinkBox is a private beta for people who want to give themselves a small surprise while deciding in advance how much to spend.";
export const metadata = publicMetadata("/about", "About BlinkBox | AI-Assisted Self-Gifting", intro);
export default function About() {
  return <PublicInfo title="About BlinkBox" intro={intro}>
    <JsonLd data={{ "@type": "AboutPage", name: "About BlinkBox", url: absolute("/about"),
      about: { "@type": "Organization", name: "BlinkBox", "@id": absolute("/#organization"), url: absolute("/") } }} />
    <article className="card">
      <h2>Why leave the choice open?</h2>
      <p>Picking out your own present usually means knowing exactly what you’ll get. With BlinkBox you can decide what fits your life, then leave room for a choice you didn’t make yourself.</p>
      <h2>What you control</h2>
      <p>You choose your favorite categories, block unwanted categories and limit the price and frequency of gifts. You can also pause your budget. A human reviews each AI recommendation before purchase during the beta.</p>
      <h2>What the beta covers</h2>
      <p>BlinkBox works with a limited catalog of digital and physical gifts. Availability varies. You can <a href="/how-it-works">follow the selection process</a> or <a href="/support">contact the team</a> for help with an order.</p>
    </article>
  </PublicInfo>;
}
