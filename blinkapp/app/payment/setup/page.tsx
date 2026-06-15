import { getCurrentUser } from "@/lib/auth";
import { getCurrentBudgetPeriod, getLatestBudget } from "@/lib/budget-service";
import { getDefaultPaymentMethod } from "@/lib/payment-service";
import { currency } from "@/lib/utils";
import { CreditCard, LockKeyhole, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PaymentSetupPage({
  searchParams
}: {
  searchParams: Promise<{ setup_intent?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) return null;

  const { setup_intent: setupIntentId } = await searchParams;
  const budget = getLatestBudget(user.id);
  const period = getCurrentBudgetPeriod(user.id);
  const paymentMethod = getDefaultPaymentMethod(user.id);

  return (
    <main className="page">
      <h1>Stripe setup</h1>
      <p className="lede">
        Review your budget payment authorization, then save a card for future off-session gift
        charges. BlinkBox still requires admin approval before any gift charge or fulfilment.
      </p>

      <section className="grid">
        <form className="card sky stack" action="/api/payment/setup/complete" method="post">
          <div className="actions" style={{ justifyContent: "space-between", marginTop: 0 }}>
            <h2>
              <CreditCard size={22} strokeWidth={3} /> Payment method
            </h2>
            <span className="pill">SetupIntent</span>
          </div>

          <p className="muted">
            {setupIntentId
              ? `SetupIntent ${setupIntentId} is ready to confirm.`
              : "A setup intent is ready to confirm."}
          </p>

          <label>
            Card number
            <input
              inputMode="numeric"
              name="cardNumber"
              placeholder="4242 4242 4242 4242"
              required
            />
          </label>
          <div className="split-fields">
            <label>
              Expiry
              <input inputMode="numeric" name="expiry" placeholder="12 / 34" required />
            </label>
            <label>
              CVC
              <input inputMode="numeric" name="cvc" placeholder="123" required />
            </label>
          </div>
          <label>
            Name on card
            <input name="nameOnCard" defaultValue={user.name} required />
          </label>

          <label className="check-row">
            <input name="authorized" type="checkbox" required />
            <span>
              I authorize BlinkBox to save this payment method and charge approved gifts within my
              active budget.
            </span>
          </label>

          <button type="submit">
            <ShieldCheck size={18} strokeWidth={3} />
            Complete setup
          </button>
        </form>

        <section className="card mint stack">
          <h2>
            <LockKeyhole size={22} strokeWidth={3} /> Budget authorization
          </h2>
          <p>
            <strong>{budget ? currency(budget.budgetAmountCents) : "$0.00"}</strong>{" "}
            {budget ? `${budget.periodType} budget` : "budget"}
          </p>
          <p className="muted">
            {budget
              ? `Status: ${budget.status}. Interval: every ${budget.periodIntervalCount} ${budget.periodType} period.`
              : "Set a budget before saving a payment method."}
          </p>
          {period ? (
            <p className="muted">
              Current window ends {new Date(period.periodEnd).toLocaleDateString()}.
            </p>
          ) : null}
          <p className="muted">
            {paymentMethod
              ? "A saved payment method is already on file; completing setup will refresh the saved authorization."
              : "No saved payment method is on file yet."}
          </p>
        </section>
      </section>
    </main>
  );
}
