import { JsonLd } from "@/components/PublicInfo";
import { origin, publicMetadata, publicSite } from "@/lib/discovery";
import { readStorefrontOpen } from "@/lib/database-state";
import { Sparkles, WandSparkles } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = {
  ...publicMetadata("/", "BlinkBox | AI Surprise Gifts for Yourself",
    "Choose your budget, favorite categories and gift limits. BlinkBox suggests a surprise from available gifts, with human review before any charge."),
  verification: publicSite ? { google: "i6a4cCnbwUOTWYTHKLpxUw0h-6wpI38UWapFiu2SDD0" } : undefined
};

export default async function HomePage() {
  const open = await readStorefrontOpen();
  return (
    <main className="page home-page">
      <JsonLd data={{ "@graph": [
        { "@type": "Organization", "@id": origin + "/#organization", name: "BlinkBox", url: origin + "/", logo: origin + "/icon.svg" },
        { "@type": "WebSite", name: "BlinkBox", url: origin + "/", publisher: { "@id": origin + "/#organization" } }
      ] }} />
      <section className="hero hero-single home-quiet">
        <div className="mystery-orb" aria-hidden="true">
          <WandSparkles size={42} strokeWidth={2.5} />
        </div>
        <div className="hero-copy quiet-card">
          <span className="tiny-note">BlinkBox</span>
          <h1>A little surprise, chosen for you.</h1>
          <p className="lede">
            Tell us what you like and set a spending limit. AI picks a surprise from available gifts, and a person reviews it before you’re charged.
          </p>
          <div className="actions">
            {open ? <a className="button" href="/onboarding">
              <Sparkles size={18} strokeWidth={3} />
              Begin
            </a> : <><p role="status" className="muted">BlinkBox is currently closed while we prepare our private beta.</p><a className="button secondary" href="/login">Sign in</a></>}
            <a href="/how-it-works" className="info-home">How it works</a>
          </div>
        </div>
      </section>
    </main>
  );
}
