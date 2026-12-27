import { getState } from "@/lib/mock-store";
import { withPageState } from "@/lib/database-state";
import { getCurrentUser } from "@/lib/auth";
import {
  getCurrentBudgetPeriod,
  getLatestBudget,
  getRemainingBudget
} from "@/lib/budget-service";
import { BudgetCompleteView } from "./budget-complete-view";
import { getShippingAddress } from "@/lib/address-service";
import { getDefaultPaymentMethod } from "@/lib/payment-method-service";
import { hasAcceptedCurrentTerms } from "@/lib/terms-service";
import { currency } from "@/lib/utils";
import { Ban, CreditCard, Save } from "lucide-react";

export const dynamic = "force-dynamic";

async function BudgetPage({
  searchParams
}: {
  searchParams: Promise<{ setup?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) return null;
  const { setup } = await searchParams;
  const budget = getLatestBudget(user.id);
  const entries = getState().ledger.filter(entry => entry.userId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const period = getCurrentBudgetPeriod(user.id);
  const remainingBudget = getRemainingBudget(user.id);
  const paymentMethod = getDefaultPaymentMethod(user.id);
  const shippingAddress = getShippingAddress(user.id);
  const acceptedGeneralTerms = hasAcceptedCurrentTerms(user.id, "general");

  if (setup === "complete") {
    return (
      <BudgetCompleteView
        budget={budget}
        period={period}
        paymentMethod={paymentMethod}
        remainingBudget={remainingBudget}
        shippingAddress={shippingAddress}
      />
    );
  }

  return (
    <main className="page">
      <h1>Budget payment</h1>
      {!acceptedGeneralTerms ? (
        <section className="card soft setup-banner" role="alert">
          <h2>Terms required</h2>
          <p className="muted">
            Please complete onboarding and accept the BlinkBox Terms and Conditions before saving a
            budget.
          </p>
          <a className="button secondary" href="/onboarding">
            Return to onboarding
          </a>
        </section>
      ) : null}
      {setup === "failed" || setup === "canceled" ? (
        <section className="card soft setup-banner" role="alert">
          <h2>Stripe setup {setup}</h2>
          <p className="muted">
            Your budget terms are saved, but the payment method setup was not completed.
          </p>
        </section>
      ) : null}
      {setup === "budget_required" ? (
        <section className="card soft setup-banner" role="alert">
          <h2>Save a budget first</h2>
          <p className="muted">
            Choose a budget amount and period before starting Stripe setup.
          </p>
        </section>
      ) : null}
      {setup === "revoked" ? (
        <section className="card soft setup-banner" role="status">
          <h2>Payment setup revoked</h2>
          <p className="muted">
            Your budget is paused and the saved payment setup is no longer available for future
            gift charges.
          </p>
        </section>
      ) : null}
      {setup === "status_updated" ? (
        <section className="card soft setup-banner" role="status">
          <h2>Budget status updated</h2>
          <p className="muted">
            Your budget is now {budget?.status === "paused" ? "paused" : "active"}.
          </p>
        </section>
      ) : null}
      <section className="grid">
        <form className="card sunny stack" action="/api/budget" method="post">
          <h2>Period budget</h2>
          <label>
            Budget amount
            <input
              name="budgetAmount"
              type="number"
              min="5"
              max="500"
              step="1"
              defaultValue={budget ? budget.budgetAmountCents / 100 : 35}
              required
            />
          </label>
          <label>
            Period
            <select
              name="periodType"
              defaultValue={budget?.periodType === "weekly" ? "weekly" : "monthly"}
            >
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </label>
          <input name="periodIntervalCount" type="hidden" value="1" />
          {period ? (
            <p className="muted">
              Remaining active-period budget: {currency(remainingBudget)}. Window ends{" "}
              {new Date(period.periodEnd).toLocaleDateString()}.
            </p>
          ) : null}
          {setup === "consent_required" && <p role="alert">Review and accept the budget terms to continue.</p>}
          <p className="muted">
            Stripe saves your payment method. During private beta, an admin must approve each
            gift before we reserve funds or charge you. Refunds do not replenish your budget.
          </p>
          <label className="check-row">
            <input type="checkbox" name="acceptedBudgetTerms" required />
            I authorize BlinkBox to save my payment method and charge it automatically for
            approved gifts up to the selected USD budget each period.
          </label>
          <button type="submit">
            <Save size={18} strokeWidth={3} />
            Save budget and continue to Stripe
          </button>
        </form>

        {budget ? (
          <section className="card soft stack">
            <h2>Budget status</h2>
            <p className="muted">
              Mark the budget active when BlinkBox can consider approved gift charges. Pause it to
              stop new budget reservations.
            </p>
            <form className="stack" action="/api/budget/status" method="post">
              <label>
                Status
                <select name="status" defaultValue={budget.status === "paused" ? "paused" : "active"}>
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                </select>
              </label>
              <button className="secondary" type="submit">
                <Save size={18} strokeWidth={3} />
                Update status
              </button>
            </form>
          </section>
        ) : null}

        <section className="card sky stack">
          <h2>Payment setup</h2>
          <form action="/api/payment/setup" method="post">
            <button type="submit">
              <CreditCard size={18} strokeWidth={3} />
              Start Stripe setup
            </button>
          </form>
          <p className="muted">
            BlinkBox uses secure Stripe setup for future off-session gift charges. Private beta
            still requires admin approval before budget reservation or charge.
          </p>
          <p className="muted">
            {paymentMethod
              ? "A saved Stripe authorization is on file. Saving your budget lets you review and refresh it in Stripe Checkout."
              : "Save your budget, then complete Stripe Checkout setup to add a card authorization."}
          </p>
          {paymentMethod ? (
            <form action="/api/budget/revoke" method="post">
              <button className="danger" type="submit">
                <Ban size={18} strokeWidth={3} />
                Revoke payment setup
              </button>
            </form>
          ) : null}
        </section>
      </section>
      {entries.length > 0 && (
        <section className="card stack">
          <h2>Payment history</h2>
          <p>Refunds return money to your payment method without increasing the period budget.</p>
          {entries.map(entry => (
            <p key={entry.id}>
              <strong>{entry.type} · {currency(entry.amountCents)}</strong>
              {" · "}{new Date(entry.createdAt).toLocaleDateString("en-US", { timeZone: user.timezone })}
              {entry.orderId && <span> · {entry.orderId}</span>}
            </p>
          ))}
        </section>
      )}
    </main>
  );
}

export default withPageState(BudgetPage);
