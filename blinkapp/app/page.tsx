import type { Metadata } from "next";
import { withPageState } from "@/lib/database-state";
import { isStorefrontOpen } from "@/lib/storefront-service";
import { Sparkles, WandSparkles } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { alternates: { canonical: "/" }, openGraph: { url: "/", title: "BlinkBox | AI Surprise Gifting", description: "Thoughtful surprise gifts within a budget you control." } };

function HomePage() {
  const open = isStorefrontOpen();
  return (
    <main className="page home-page">
      <section className="hero hero-single home-quiet">
        <div className="mystery-orb" aria-hidden="true">
          <WandSparkles size={42} strokeWidth={2.5} />
        </div>
        <div className="hero-copy quiet-card">
          <span className="tiny-note">BlinkBox</span>
          <h1>A little surprise, chosen for you.</h1>
          <p className="lede">
            Life is hard. Make yourself happy. Set up a budget payment, and your little AI
            companion will propose a mystery gift just for you.
          </p>
          <div className="actions">
            {open ? <a className="button" href="/onboarding">
              <Sparkles size={18} strokeWidth={3} />
              Begin
            </a> : <><p role="status" className="muted">BlinkBox is currently closed while we prepare our private beta.</p><a className="button secondary" href="/login">Sign in</a></>}
          </div>
        </div>
      </section>
    </main>
  );
}

export default withPageState(HomePage);
