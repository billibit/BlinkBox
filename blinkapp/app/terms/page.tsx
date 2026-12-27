import { publicMetadata } from "@/lib/discovery";
import {
  BUDGET_TERMS_VERSION,
  GENERAL_TERMS_VERSION,
  renderBudgetPaymentTermsText,
  renderGeneralTermsText
} from "@/lib/terms-service";

export const metadata = publicMetadata("/terms", "Terms and Conditions | BlinkBox", "Read the private beta terms for gift preferences, payment authorization, spending limits and refunds.");

export const dynamic = "force-dynamic";

export default function TermsPage() {
  const generalTerms = renderGeneralTermsText().split("\n");
  const budgetTerms = renderBudgetPaymentTermsText({
    budgetAmountCents: 3500,
    currency: "usd",
    periodType: "monthly",
    periodIntervalCount: 1
  }).split("\n");

  return (
    <main className="page">
      <h1>Terms and Conditions</h1>
      <p className="lede">
        These terms explain how BlinkBox uses your information, shipping details, and budget
        payment authorization during the private beta.
      </p>

      <section className="grid">
        <section className="card sky stack">
          <h2>General Terms</h2>
          <span className="pill">{GENERAL_TERMS_VERSION}</span>
          {generalTerms.map((term) => (
            <p className="muted" key={term}>
              {term}
            </p>
          ))}
        </section>

        <section className="card mint stack">
          <h2>Budget Payment Terms</h2>
          <span className="pill">{BUDGET_TERMS_VERSION}</span>
          {budgetTerms.map((term) => (
            <p className="muted" key={term}>
              {term}
            </p>
          ))}
          <p className="muted">
            The exact budget amount and period you choose on the budget page are recorded with your
            payment consent.
          </p>
        </section>
      </section>
    </main>
  );
}
