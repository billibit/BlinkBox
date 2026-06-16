import { currency } from "@/lib/utils";
import type { BudgetPeriod, PaymentBudget, PaymentMethod } from "@/lib/types";
import { ArrowRight, CircleCheckBig, Gift, ShieldCheck, WalletCards } from "lucide-react";

type BudgetCompleteViewProps = {
  budget: PaymentBudget | null;
  period: BudgetPeriod | null;
  paymentMethod: PaymentMethod | null;
  remainingBudget: number;
};

export function BudgetCompleteView({
  budget,
  period,
  paymentMethod,
  remainingBudget
}: BudgetCompleteViewProps) {
  return (
    <main className="page budget-complete-page">
      <section className="budget-success">
        <div className="success-mark" aria-hidden="true">
          <CircleCheckBig size={48} strokeWidth={2.8} />
        </div>
        <span className="tiny-note">Budget payment complete</span>
        <h1>Your budget is ready.</h1>
        <p className="lede">
          Stripe setup is complete and your payment method is saved for future approved gift
          charges. BlinkBox still requires admin approval before any budget reservation,
          PaymentIntent, charge, order advancement, or fulfilment.
        </p>
        <div className="actions success-actions">
          <a className="button" href="/gifts">
            <Gift size={18} strokeWidth={3} />
            View gift flow
          </a>
          <a className="button secondary" href="/budget">
            <WalletCards size={18} strokeWidth={3} />
            Manage budget
          </a>
        </div>
      </section>

      <section className="grid success-grid" aria-label="Budget setup summary">
        <section className="card mint stack">
          <h2>
            <WalletCards size={22} strokeWidth={3} /> Budget summary
          </h2>
          <div className="summary-list">
            <div>
              <span>Budget</span>
              <strong>{budget ? currency(budget.budgetAmountCents) : "Not set"}</strong>
            </div>
            <div>
              <span>Period</span>
              <strong>
                {budget
                  ? `${budget.periodIntervalCount} ${budget.periodType}`
                  : "No active budget"}
              </strong>
            </div>
            <div>
              <span>Status</span>
              <strong>{budget ? budget.status : "Missing"}</strong>
            </div>
            <div>
              <span>Available now</span>
              <strong>{currency(remainingBudget)}</strong>
            </div>
          </div>
          {period ? (
            <p className="muted">
              Current budget window ends {new Date(period.periodEnd).toLocaleDateString()}.
            </p>
          ) : null}
        </section>

        <section className="card sky stack">
          <h2>
            <ShieldCheck size={22} strokeWidth={3} /> Payment authorization
          </h2>
          <div className="summary-list">
            <div>
              <span>Stripe setup</span>
              <strong>{paymentMethod?.setupComplete ? "Complete" : "Needs setup"}</strong>
            </div>
            <div>
              <span>Saved method</span>
              <strong>{paymentMethod ? "On file" : "Missing"}</strong>
            </div>
            <div>
              <span>Charge gate</span>
              <strong>Admin approval</strong>
            </div>
          </div>
          <p className="muted">
            Agent recommendations can start the review flow, but they cannot approve, charge, or
            fulfil gifts.
          </p>
          <a className="button secondary" href="/admin/decisions">
            Review admin queue
            <ArrowRight size={18} strokeWidth={3} />
          </a>
        </section>
      </section>
    </main>
  );
}
