import { beforeEach, describe, expect, it } from "vitest";
import { POST as startSetup } from "../app/api/payment/setup/route";
import { GET as completeSetup } from "../app/api/payment/setup/complete/route";
import { getLatestBudget } from "../lib/budget-service";
import { getState, resetStateForTests } from "../lib/mock-store";

describe("Stripe Checkout setup completion", () => {
  beforeEach(() => resetStateForTests());

  it("starts a Checkout setup session with budget metadata", async () => {
    const response = await startSetup(new Request("http://localhost/api/payment/setup"));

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
  });

  it("stores Stripe references and links the payment method to the latest budget", async () => {
    await startSetup(new Request("http://localhost/api/payment/setup"));
    const session = getState().checkoutSetupSessions[0];
    if (!session) throw new Error("Expected checkout setup session");

    const response = await completeSetup(
      new Request(`http://localhost/api/payment/setup/complete?session_id=${session.id}`)
    );

    const paymentMethod = getState().paymentMethods.find((method) => method.default);
    expect(response.headers.get("location")).toBe("http://localhost/budget?setup=complete");
    expect(session.status).toBe("complete");
    expect(paymentMethod).toMatchObject({
      userId: "user_beta_1",
      stripeCustomerId: session.stripeCustomerId,
      stripePaymentMethodId: session.stripePaymentMethodId,
      stripeSetupIntentId: session.stripeSetupIntentId,
      setupComplete: true
    });
    expect(getLatestBudget("user_beta_1")?.paymentMethodId).toBe(paymentMethod?.id);
  });

  it("redirects failed when the Checkout session id is missing or invalid", async () => {
    const missing = await completeSetup(new Request("http://localhost/api/payment/setup/complete"));
    const invalid = await completeSetup(
      new Request("http://localhost/api/payment/setup/complete?session_id=cs_demo_missing")
    );

    expect(missing.headers.get("location")).toBe("http://localhost/budget?setup=failed");
    expect(invalid.headers.get("location")).toBe("http://localhost/budget?setup=failed");
  });
});
