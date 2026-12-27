import { beforeEach, describe, expect, it } from "vitest";
import { approveDecision } from "../lib/decision-service";
import { getState, resetStateForTests } from "../lib/mock-store";

describe("admin decision flow", () => {
  beforeEach(() => {
    resetStateForTests();
    getState().paymentMethods.push({ id: "pm_ref_demo", userId: "user_beta_1", stripeCustomerId: "cus_demo_beta", stripePaymentMethodId: "pm_demo_beta", default: true, setupComplete: true });
  });

  it("does not create an order before admin approval", () => {
    expect(getState().decisions[0]?.status).toBe("pending_admin_review");
    expect(getState().orders).toHaveLength(0);
    expect(getState().ledger).toHaveLength(0);
    expect(getState().budgetReservations).toHaveLength(0);
  });

  it("reserves budget and creates an order and payment intent after approval", async () => {
    const order = await approveDecision("decision_1", "admin_1");

    expect(order.status).toBe("manual_fulfillment");
    expect(order.budgetId).toBe("budget_1");
    expect(order.periodKey).toBe("budget_1:2026-06");
    expect(order.stripePaymentIntentId).toMatch(/^pi_demo/);
    expect(getState().ledger).toHaveLength(1);
    expect(getState().budgetReservations[0]?.status).toBe("captured");
  });
});

it("an admin hold blocks new decisions and approvals without changing customer consent", async () => {
  resetStateForTests();
  const { listDueSchedules } = await import("../lib/schedule-service");
  const state = getState();
  state.schedules[0].paused = true;
  expect(listDueSchedules()).toHaveLength(0);
  await expect(approveDecision("decision_1", "admin_1")).rejects.toThrow(/paused/);
  expect(state.budgets[0].status).toBe("active");
  expect(state.orders).toHaveLength(0);
  expect(state.budgetReservations).toHaveLength(0);
  expect(state.ledger).toHaveLength(0);
});

it("renders a review card after the page database scope has ended", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { DecisionCard } = await import("../components/decision/DecisionCard");
  const store = await import("../lib/mock-store");
  const { vi } = await import("vitest");
  resetStateForTests();
  const decision = getState().decisions[0];
  const item = getState().catalog[0];
  const access = vi.spyOn(store, "getState").mockImplementation(() => {
    throw new Error("Database request scope required");
  });
  try {
    const html = renderToStaticMarkup(createElement(DecisionCard, {
      decision, item, recipient: "Preview QA", budgetStatus: "active", remainingCents: 1500
    }));
    expect(html).toContain("Preview QA");
    expect(html).toContain("$15.00 available");
    expect(access).not.toHaveBeenCalled();
  } finally {
    access.mockRestore();
  }
});
