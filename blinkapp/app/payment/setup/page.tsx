import { withPageState } from "@/lib/database-state";
import { getCurrentUser } from "@/lib/auth";
import { getCurrentBudgetPeriod, getLatestBudget } from "@/lib/budget-service";
import { getDefaultPaymentMethod } from "@/lib/payment-method-service";
import { currency } from "@/lib/utils";
import { CreditCard, LockKeyhole } from "lucide-react";

export const dynamic = "force-dynamic";

async function PaymentSetupPage({
  searchParams
}: {
  searchParams: Promise<{ checkout_session?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) return null;

  const { checkout_session: checkoutSessionId } = await searchParams;
  const budget = getLatestBudget(user.id);
  const period = getCurrentBudgetPeriod(user.id);
  const paymentMethod = getDefaultPaymentMethod(user.id);
  const completeUrl = checkoutSessionId
    ? `/api/payment/setup/complete?session_id=${encodeURIComponent(checkoutSessionId)}`
    : null;

  return (
    <main className="page">
      <h1>Stripe Checkout setup</h1>
      <p className="lede">
        BlinkBox uses Stripe Checkout to save your payment method for future off-session gift
        charges. Admin approval is still required before any gift charge or fulfilment.
      </p>

      <section className="grid">
        <section className="card sky stack">
          <div className="actions" style={{ justifyContent: "space-between", marginTop: 0 }}>
            <h2>
              <CreditCard size={22} strokeWidth={3} /> Payment method
            </h2>
            <span className="pill">Stripe Checkout</span>
          </div>
          <p className="muted">
            Continue to Stripe hosted setup to save a card. BlinkBox never collects or
            stores raw card details.
          </p>
          {completeUrl ? (
            <a className="button" href={completeUrl}>
              <CreditCard size={18} strokeWidth={3} />
              Continue to Stripe Checkout
            </a>
          ) : (
            <form action="/api/payment/setup" method="post">
              <button type="submit">
                <CreditCard size={18} strokeWidth={3} />
                Continue to Stripe Checkout
              </button>
            </form>
          )}
        </section>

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
              ? "A saved payment method is already on file; Stripe setup will refresh the saved authorization."
              : "No saved payment method is on file yet."}
          </p>
        </section>
      </section>
    </main>
  );
}

export default withPageState(PaymentSetupPage);
