import { JsonLd, PublicInfo } from "@/components/PublicInfo";
import { publicMetadata } from "@/lib/discovery";

const intro = "Answers about gift selection, payment timing, spending limits and what happens if a surprise misses the mark.";
export const metadata = publicMetadata("/faq", "Surprise Gift and Budget FAQ | BlinkBox", intro);
const answers = [
  ["What is BlinkBox?", "BlinkBox is a private beta for AI-assisted self-gifting. You set preferences and a spending limit. The app proposes a surprise from available items for a person to review."],
  ["Does setting a budget charge my card?", "Setting up a payment method with Stripe saves it for future approved gifts. A $20 budget does not trigger a $20 purchase. Individual approved gifts may be charged automatically within your remaining budget."],
  ["Do I approve every gift?", "You authorize the spending limit and payment terms in advance. A BlinkBox administrator reviews each gift before the app reserves budget or charges your saved payment method. You may not see the choice before purchase."],
  ["Can I choose digital gifts only?", "Yes. Choose digital only during onboarding or in your preferences. Physical gifts require a shipping address. Actual choices depend on inventory."],
  ["Will I get a gift every month?", "A monthly budget sets a spending window. No gift is guaranteed. If no eligible item is available, no purchase is made on that run."],
  ["Can I stop future purchases?", "Set your budget status to Paused and save it. Contact support about an order that has already been charged."],
  ["What if I need a refund or replacement?", "Open Support, choose the related order and describe the problem. A refund does not restore spending room for the current budget period."],
  ["How do I avoid getting the same gift again?", "Open gift history and leave feedback on the fulfilled order. An item marked as disliked or rated two stars or below is excluded from future recommendations."]
];

export default function FAQ() {
  return <PublicInfo title="Frequently asked questions" intro={intro}>
    <JsonLd data={{ "@type": "FAQPage", mainEntity: answers.map(([name, text]) =>
      ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })) }} />
    {answers.map(([q, a]) => <details key={q} className="card"><summary>{q}</summary><p>{a}</p></details>)}
    <p className="section-band">Need help with a specific order? <a href="/support">Contact support</a></p>
  </PublicInfo>;
}
