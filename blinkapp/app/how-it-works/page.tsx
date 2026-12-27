import { PublicInfo } from "@/components/PublicInfo";
import { publicMetadata } from "@/lib/discovery";
const intro = "Set your preferences and budget, see how a surprise gets selected and understand when your saved card can be charged.";
export const metadata = publicMetadata("/how-it-works", "How AI Surprise Gifting Works | BlinkBox", intro);
export default function HowItWorks() {
  return <PublicInfo title="How BlinkBox works" intro={intro}>
    <article className="card">
      <h2>1. Tell us what you enjoy</h2>
      <p>Describe a hobby or a moment in your day. Pick physical gifts, digital gifts or either. You can also block categories, cap the price of one gift and set a minimum gap between gifts.</p>
      <h2>2. Set a spending limit</h2>
      <p>Choose a budget from $5 to $500 and a period. Review the <a href="/terms">payment terms</a> and save your payment method with Stripe. You authorize future charges for approved gifts. A budget is a ceiling, so setting it does not spend the full amount.</p>
      <h2>3. Get a match when a gift fits</h2>
      <p>When a scheduled review runs, BlinkBox filters the available catalog using your limits, past feedback and remaining budget. AI recommends one eligible gift. If nothing qualifies, the run ends without a purchase.</p>
      <h2>4. A person reviews the choice</h2>
      <p>During the private beta, an administrator must approve the gift before the app reserves budget or charges your card. An approved gift can be paid for automatically without asking you to check out again.</p>
      <h2>5. Find your surprise</h2>
      <p>After payment, the team prepares the order. Look in gift history for updates and delivery information. Leave feedback after fulfilment or <a href="/support">ask for help</a> with the order.</p>
    </article>
    <p className="section-band"><a href="/faq">Read common questions about billing and refunds</a></p>
  </PublicInfo>;
}
