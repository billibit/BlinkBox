import { currency } from "@/lib/utils";
import type { Address, BudgetPeriod, PaymentBudget, PaymentMethod } from "@/lib/types";
import { CircleCheckBig, Gift, MapPin, ShieldCheck, WalletCards } from "lucide-react";

type BudgetCompleteViewProps = {
  budget: PaymentBudget | null;
  period: BudgetPeriod | null;
  paymentMethod: PaymentMethod | null;
  remainingBudget: number;
  shippingAddress: Address | null;
};

function periodLabel(budget: PaymentBudget) {
  if (budget.periodIntervalCount === 1) {
    return budget.periodType === "weekly" ? "Weekly" : "Monthly";
  }

  return `Every ${budget.periodIntervalCount} ${budget.periodType} periods`;
}

export function BudgetCompleteView({
  budget,
  period,
  paymentMethod,
  remainingBudget,
  shippingAddress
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
            View gift history
          </a>
          <a className="button secondary" href="/budget">
            <WalletCards size={18} strokeWidth={3} />
            Manage budget
          </a>
          {!shippingAddress ? (
            <a className="button secondary" href="/profile?shipping=required">
              <MapPin size={18} strokeWidth={3} />
              Add shipping
            </a>
          ) : null}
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
              <strong>{budget ? periodLabel(budget) : "No active budget"}</strong>
            </div>
            <div>
              <span>Status</span>
              <strong>{budget ? budget.status : "Missing"}</strong>
            </div>
            <div>
              <span>Available now</span>
              <strong>{currency(remainingBudget)}</strong>
            </div>
            <div>
              <span>Shipping</span>
              <strong>{shippingAddress ? "Ready" : "Needed"}</strong>
            </div>
          </div>
          {period ? (
            <p className="muted">
              Current budget window ends {new Date(period.periodEnd).toLocaleDateString()}.
            </p>
          ) : null}
          {shippingAddress ? (
            <p className="muted">
              Shipping to {shippingAddress.recipientName}, {shippingAddress.city},{" "}
              {shippingAddress.state}.
            </p>
          ) : (
            <p className="muted">
              Add shipping before BlinkBox can fulfil a physical gift.
            </p>
          )}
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
        </section>
      </section>
    </main>
  );
}
