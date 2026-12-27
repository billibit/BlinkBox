import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "../app/api/budget/route";
import { getLatestBudget } from "../lib/budget-service";
import { getState, resetStateForTests } from "../lib/mock-store";

function budgetRequest(budgetAmount: string) {
  const formData = new FormData();
  formData.set("budgetAmount", budgetAmount);
  formData.set("periodType", "weekly");
  formData.set("periodIntervalCount", "1");
  formData.set("status", "active");
  formData.set("acceptedBudgetTerms", "on");

  return new Request("http://localhost/api/budget", {
    method: "POST",
    body: formData
  });
}

describe("budget setup route", () => {
  beforeEach(() => resetStateForTests());

  it("does not accept terms or create a session without explicit consent", async () => {
    const before = structuredClone(getState());
    const data = await budgetRequest("42").formData();
    data.delete("acceptedBudgetTerms");
    const response = await POST(new Request("http://localhost/api/budget", { method: "POST", body: data }));
    expect(response.headers.get("location")).toContain("consent_required");
    expect(getState()).toEqual(before);
  });

  it("saves budget terms and starts Stripe setup", async () => {
    const response = await POST(budgetRequest("42"));

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toMatch(
      /^http:\/\/localhost\/payment\/setup\?checkout_session=cs_demo/
    );
    expect(getState().checkoutSetupSessions[0]).toMatchObject({
      userId: "user_beta_1",
      budgetId: "budget_1",
      provider: "demo_checkout",
      status: "created"
    });
    expect(getLatestBudget("user_beta_1")?.budgetAmountCents).toBe(4200);
    expect(getLatestBudget("user_beta_1")?.periodType).toBe("weekly");
  });

  it("saves budget terms and starts Stripe setup when payment is missing", async () => {
    getState().paymentMethods = [];

    const response = await POST(budgetRequest("55"));

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toMatch(
      /^http:\/\/localhost\/payment\/setup\?checkout_session=cs_demo/
    );
    expect(getLatestBudget("user_beta_1")?.budgetAmountCents).toBe(5500);
  });
});
