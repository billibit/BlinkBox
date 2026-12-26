import { beforeEach, describe, expect, it } from "vitest";
import { approveDecision } from "../lib/decision-service";
import { getRemainingBudget } from "../lib/budget-service";
import { getState, resetStateForTests } from "../lib/mock-store";

describe("payment budget guardrail", () => {
  beforeEach(() => {
    resetStateForTests();
    getState().paymentMethods.push({ id: "pm_ref_demo", userId: "user_beta_1", stripeCustomerId: "cus_demo_beta", stripePaymentMethodId: "pm_demo_beta", default: true, setupComplete: true });
  });

  it("reserves and captures active-period budget for an approved decision", async () => {
    await approveDecision("decision_1", "admin_1");

    const charges = getState().ledger.filter((entry) => entry.type === "charge");
    expect(charges).toHaveLength(1);
    expect(charges[0]?.idempotencyKey).toContain("gift-charge:");
    expect(charges[0]?.budgetId).toBe("budget_1");
    expect(getState().budgetReservations[0]?.status).toBe("captured");
    expect(getState().budgetPeriods[0]?.usedAmountCents).toBe(1800);
    expect(getState().budgetPeriods[0]?.reservedAmountCents).toBe(0);
    expect(getRemainingBudget("user_beta_1")).toBe(1700);
  });

  it("rejects an approved gift when it exceeds the active budget", async () => {
    const budget = getState().budgets[0];
    if (!budget) throw new Error("Expected seed budget");
    budget.budgetAmountCents = 1000;

    await expect(approveDecision("decision_1", "admin_1")).rejects.toThrow(
      "Gift exceeds remaining budget"
    );
    expect(getState().orders).toHaveLength(0);
    expect(getState().ledger).toHaveLength(0);
    expect(getState().budgetReservations).toHaveLength(0);
  });
});
