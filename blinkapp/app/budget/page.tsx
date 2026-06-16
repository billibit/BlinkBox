import { getCurrentUser } from "@/lib/auth";
import {
  getCurrentBudgetPeriod,
  getLatestBudget,
  getRemainingBudget
} from "@/lib/budget-service";
import { BudgetCompleteView } from "./budget-complete-view";
import { getDefaultPaymentMethod } from "@/lib/payment-method-service";
import { currency } from "@/lib/utils";
import { CreditCard, Save } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function BudgetPage({
  searchParams
}: {
  searchParams: Promise<{ setup?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) return null;
  const { setup } = await searchParams;
  const budget = getLatestBudget(user.id);
  const period = getCurrentBudgetPeriod(user.id);
  const remainingBudget = getRemainingBudget(user.id);
  const paymentMethod = getDefaultPaymentMethod(user.id);

  if (setup === "complete") {
    return (
      <BudgetCompleteView
        budget={budget}
        period={period}
        paymentMethod={paymentMethod}
        remainingBudget={remainingBudget}
      />
    );
  }

  return (
    <main className="page">
      <h1>Budget payment</h1>
      {setup === "failed" || setup === "canceled" ? (
        <section className="card soft setup-banner" role="alert">
          <h2>Stripe setup {setup}</h2>
          <p className="muted">
            Your budget terms are saved, but the payment method setup was not completed.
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
              step="1"
              defaultValue={budget ? budget.budgetAmountCents / 100 : 35}
              required
            />
          </label>
          <label>
            Period
            <select name="periodType" defaultValue={budget?.periodType ?? "monthly"}>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="custom">Custom</option>
            </select>
          </label>
          <label>
            Interval count
            <input
              name="periodIntervalCount"
              type="number"
              min="1"
              max="12"
              defaultValue={budget?.periodIntervalCount ?? 1}
              required
            />
          </label>
          <label>
            Budget status
            <select name="status" defaultValue={budget?.status === "paused" ? "paused" : "active"}>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
            </select>
          </label>
          {period ? (
            <p className="muted">
              Remaining active-period budget: {currency(remainingBudget)}. Window ends{" "}
              {new Date(period.periodEnd).toLocaleDateString()}.
            </p>
          ) : null}
          <button type="submit">
            <Save size={18} strokeWidth={3} />
            Save budget and continue to Stripe
          </button>
        </form>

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
        </section>
      </section>
    </main>
  );
}
