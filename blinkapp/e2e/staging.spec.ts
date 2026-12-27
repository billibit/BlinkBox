import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getState, resetStateForTests } from "../lib/mock-store";
import { POST as changeStorefront } from "../app/api/admin/storefront/route";
import { POST as createBudget } from "../app/api/budget/route";
import { POST as startSetup } from "../app/api/payment/setup/route";
import { POST as webhook } from "../app/api/stripe/webhook/route";
import { prepareDecisionApproval } from "../lib/decision-service";
import { reconcileGiftPayment, reconcileGiftRefund } from "../lib/payment-service";
import { stripeTags, ownsStripeMetadata, createPaymentIntent } from "../lib/stripe";
import { env } from "../lib/env";
import * as auth from "../lib/auth";

beforeEach(() => { resetStateForTests(); vi.restoreAllMocks(); });

describe("staging storefront and shared Stripe account", () => {
  it("blocks budget setup and new gift approval when closed", async () => {
    getState().storefrontOpen = false;
    expect((await createBudget(new Request("http://localhost/api/budget", { method: "POST" }))).status).toBe(503);
    expect((await startSetup(new Request("http://localhost/api/payment/setup", { method: "POST" }))).status).toBe(503);
    expect(() => prepareDecisionApproval("decision_1", "admin_1")).toThrow(/closed/);
    expect(getState().orders).toHaveLength(0);
    expect(getState().budgetReservations).toHaveLength(0);
  });
  it("requires an admin to open or close the storefront", async () => {
    getState().storefrontOpen = false;
    const request = (status: string) => new Request("http://localhost/api/admin/storefront", { method: "POST", body: new URLSearchParams({ status }) });
    expect((await changeStorefront(request("open"))).status).toBe(403);
    const admin = getState().users.find(user => user.isAdmin)!;
    vi.spyOn(auth, "getAdminUser").mockResolvedValue(admin);
    expect((await changeStorefront(request("open"))).status).toBe(303);
    expect(getState().storefrontOpen).toBe(true);
    expect((await changeStorefront(request("closed"))).status).toBe(303);
    expect(getState().storefrontOpen).toBe(false);
  });
  it("does not accept unsigned webhooks or other stores' payments", async () => {
    const original = env.STRIPE_WEBHOOK_SECRET;
    env.STRIPE_WEBHOOK_SECRET = "whsec_staging_test";
    try {
      const payload = JSON.stringify({ id: "evt_foreign", type: "payment_intent.succeeded", livemode: false, data: { object: { id: "pi_foreign", metadata: { store: "cloudyummy-preview", business: "CloudYummy.Shop", channel: "shop" } } } });
      expect((await webhook(new Request("http://localhost/api/stripe/webhook", { method: "POST", body: payload }))).status).toBe(400);
      const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: env.STRIPE_WEBHOOK_SECRET, timestamp: Math.floor(Date.now() / 1000) });
      expect((await webhook(new Request("http://localhost/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": signature } }))).status).toBe(200);
      expect(getState().ledger).toHaveLength(0);
      expect(getState().stripeEvents).toHaveLength(0);
      expect(ownsStripeMetadata({ ...stripeTags, store: "blinkbox" })).toBe(false);
    } finally { env.STRIPE_WEBHOOK_SECRET = original; }
  });
  it("refuses live Stripe keys even before a provider call", async () => {
    const original = env.STRIPE_SECRET_KEY;
    env.STRIPE_SECRET_KEY = "sk_live_not_a_real_key";
    try { await expect(createPaymentIntent({ userId: "user", orderId: "order", decisionId: "decision", budgetId: "budget", periodKey: "period", amountCents: 100, idempotencyKey: "test", customerId: "cus_test", paymentMethodId: "pm_test" })).rejects.toThrow(/Live Stripe/); }
    finally { env.STRIPE_SECRET_KEY = original; }
  });
  it("reconciles a matching payment exactly once and rejects an incorrect amount", async () => {
    getState().paymentMethods.push({ id: "pm_ref", userId: "user_beta_1", stripeCustomerId: "cus_test", stripePaymentMethodId: "pm_test", default: true, setupComplete: true });
    const order = prepareDecisionApproval("decision_1", "admin_1");
    const intent = { id: "pi_test", livemode: false, amount: order.amountCents, amount_received: order.amountCents, currency: "usd", customer: "cus_test", payment_method: "pm_test", status: "succeeded", metadata: { ...stripeTags, order: order.id, blinkbox_user_id: order.userId, blinkbox_budget_id: order.budgetId, blinkbox_decision_id: order.decisionId, blinkbox_period_key: order.periodKey } } as unknown as Stripe.PaymentIntent;
    expect(() => reconcileGiftPayment(order, { ...intent, amount: 1 })).toThrow(/mismatch/);
    expect(getState().ledger).toHaveLength(0);
    reconcileGiftPayment(order, { ...intent, status: "processing" });
    expect(order.status).toBe("payment_pending");
    reconcileGiftPayment(order, intent);
    reconcileGiftPayment(order, intent);
    expect(getState().ledger).toHaveLength(1);
    expect(order.status).toBe("manual_fulfillment");
    expect(getState().budgetReservations[0].status).toBe("captured");
    const refund = { id: "re_test", payment_intent: intent.id, status: "succeeded", currency: "usd", amount: order.amountCents, metadata: { ...stripeTags, order: order.id, blinkbox_user_id: order.userId, blinkbox_budget_id: order.budgetId } } as unknown as Stripe.Refund;
    reconcileGiftRefund(refund);
    reconcileGiftRefund(refund);
    expect(order.status).toBe("refunded");
    expect(getState().ledger.filter(entry => entry.type === "refund")).toHaveLength(1);
    expect(getState().budgetReservations[0].status).toBe("captured");
  });
});
