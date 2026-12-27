import { beforeEach, describe, expect, it } from "vitest";
import { POST as startSetup } from "../app/api/payment/setup/route";
import { GET as completeSetup } from "../app/api/payment/setup/complete/route";
import { revokeDefaultPaymentSetup } from "../lib/payment-method-service";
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
    expect(response.headers.get("location")).toBe("http://localhost/budget/complete");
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

  it("stores Stripe-collected email as pending and sends an upgrade token", async () => {
    const user = getState().users.find((candidate) => candidate.id === "user_beta_1");
    if (!user) throw new Error("Expected seed user");
    user.email = null;
    user.pendingEmail = undefined;
    user.status = "anonymous";

    await startSetup(new Request("http://localhost/api/payment/setup"));
    const session = getState().checkoutSetupSessions[0];
    if (!session) throw new Error("Expected checkout setup session");

    const response = await completeSetup(
      new Request(`http://localhost/api/payment/setup/complete?session_id=${session.id}`)
    );

    expect(response.headers.get("location")).toBe("http://localhost/budget/complete");
    expect(user.pendingEmail).toBe("stripe-customer@example.com");
    expect(user.status).toBe("email_pending");
    expect(getState().emailLoginTokens).toHaveLength(1);
    expect(getState().emailLoginTokens[0]?.email).toBe("stripe-customer@example.com");
  });

  it("redirects to Profile when Stripe setup returns no email", async () => {
    const user = getState().users.find((candidate) => candidate.id === "user_beta_1");
    if (!user) throw new Error("Expected seed user");
    user.email = null;
    user.pendingEmail = undefined;
    user.status = "anonymous";

    await startSetup(new Request("http://localhost/api/payment/setup"));
    const session = getState().checkoutSetupSessions[0];
    if (!session) throw new Error("Expected checkout setup session");
    session.customerEmail = undefined;

    const response = await completeSetup(
      new Request(`http://localhost/api/payment/setup/complete?session_id=${session.id}`)
    );

    expect(response.headers.get("location")).toBe("http://localhost/profile?email=required");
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

it("does not restore a revoked method from a late Checkout return", async () => {
  resetStateForTests();
  await startSetup(new Request("http://localhost/api/payment/setup"));
  const session = getState().checkoutSetupSessions[0];
  revokeDefaultPaymentSetup(session.userId);
  const response = await completeSetup(new Request("http://localhost/api/payment/setup/complete?session_id=" + session.id));
  expect(response.headers.get("location")).toContain("setup=failed");
  expect(getState().paymentMethods).toHaveLength(0);
});
