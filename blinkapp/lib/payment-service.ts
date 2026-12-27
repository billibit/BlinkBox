import { isProduction } from "./env";
import { requireUnpausedSchedule } from "./schedule-service";
import { enqueueNotification } from "./notification-service";
import type Stripe from "stripe";
import { usesDatabase } from "./state-context";
import { getState } from "./mock-store";
import {
  attachPaymentMethodToBudget,
  captureBudgetReservation,
  getLatestBudget,
  releaseBudgetReservation
} from "./budget-service";
import { createPaymentIntent, createSetupSession, retrieveCompletedSetupSession, ownsStripeMetadata, retrieveGiftPaymentIntent } from "./stripe";
import { upsertShippingAddress } from "./address-service";
import { sendEmailUpgradeLink } from "./email-login-service";
import { getDefaultPaymentMethod } from "./payment-method-service";
import type { User, Order } from "./types";
import { makeId, nowIso } from "./utils";

export async function startPaymentSetup(input: { user: User; requestUrl: string }) {
  return createSetupSession({
    user: input.user,
    budget: getLatestBudget(input.user.id),
    requestUrl: input.requestUrl
  });
}

export async function completePaymentSetupFromSession(input: {
  userId: string;
  sessionId: string;
  requestUrl: string;
}) {
  const pending = getState().checkoutSetupSessions.find(s => s.id === input.sessionId);
  if (!pending || pending.userId !== input.userId || pending.status === "failed") throw new Error("Unknown or revoked setup session");
  const session = await retrieveCompletedSetupSession(input.sessionId);
  if (session.userId !== input.userId) {
    throw new Error("Checkout session does not belong to the current user");
  }
  const binding = getState().checkoutSetupSessions.find(candidate => candidate.id === session.id);
  const budget = getLatestBudget(input.userId);
  if (usesDatabase() && (!binding || !budget || binding.budgetId !== budget.id || binding.consentAcceptedAt !== budget.acceptedAt)) throw new Error("Checkout consent no longer matches the active budget");
  if (usesDatabase() && binding?.status === "complete") return getDefaultPaymentMethod(input.userId);
  if (!session.stripePaymentMethodId) {
    throw new Error("Checkout session did not return a payment method");
  }

  if (session.shippingAddress) {
    upsertShippingAddress({
      userId: input.userId,
      ...session.shippingAddress
    });
  }

  if (session.customerEmail) {
    const stateUser = getState().users.find((candidate) => candidate.id === input.userId);
    const currentEmail = stateUser?.email?.toLowerCase();
    const currentPendingEmail = stateUser?.pendingEmail?.toLowerCase();
    const shouldSendEmail =
      stateUser &&
      session.customerEmail !== currentEmail &&
      session.customerEmail !== currentPendingEmail;

    if (shouldSendEmail && !stateUser.email) {
      stateUser.pendingEmail = session.customerEmail;
      stateUser.status = "email_pending";
      await sendEmailUpgradeLink({
        userId: input.userId,
        email: session.customerEmail,
        requestUrl: input.requestUrl
      });
    }
  }

  const method = upsertSavedPaymentMethod({
    userId: input.userId,
    stripeCustomerId: session.stripeCustomerId,
    stripePaymentMethodId: session.stripePaymentMethodId,
    stripeSetupIntentId: session.stripeSetupIntentId
  });
  if (binding) {
    binding.status = "complete";
    binding.stripeSetupIntentId = session.stripeSetupIntentId;
    binding.stripePaymentMethodId = session.stripePaymentMethodId;
  }
  if (budget && !getState().schedules.some(schedule => schedule.userId === input.userId)) {
    getState().schedules.push({ id: makeId("sched"), userId: input.userId, cadence: budget.periodType, nextRunAt: nowIso(), paused: false });
  }
  enqueueNotification({ id: `setup:${session.id}`, userId: input.userId, subject: "Your budget is ready", message: isProduction ? "Your payment method is saved. No gift is charged without admin approval." : "Your payment method is saved in BlinkBox staging. No gift is charged without admin approval." });
  return method;
}

export function upsertSavedPaymentMethod(input: {
  userId: string;
  stripeCustomerId: string;
  stripePaymentMethodId: string;
  stripeSetupIntentId?: string;
}) {
  const state = getState();
  const existing = state.paymentMethods.find(
    (method) => method.userId === input.userId && method.default
  );
  if (existing) {
    existing.stripeCustomerId = input.stripeCustomerId;
    existing.stripePaymentMethodId = input.stripePaymentMethodId;
    existing.stripeSetupIntentId = input.stripeSetupIntentId;
    existing.setupComplete = true;
    attachPaymentMethodToBudget(input.userId, existing.id);
    return existing;
  }

  const method = {
    id: makeId("pm_ref"),
    userId: input.userId,
    stripeCustomerId: input.stripeCustomerId,
    stripePaymentMethodId: input.stripePaymentMethodId,
    stripeSetupIntentId: input.stripeSetupIntentId,
    default: true,
    setupComplete: true
  };
  state.paymentMethods.push(method);
  attachPaymentMethodToBudget(input.userId, method.id);
  return method;
}

export function reconcileGiftPayment(order: Order, intent: Stripe.PaymentIntent) {
  const decision = getState().decisions.find(candidate => candidate.id === order.decisionId);
  if (intent.livemode !== isProduction || !ownsStripeMetadata(intent.metadata) || intent.metadata.order !== order.id ||
      intent.metadata.blinkbox_user_id !== order.userId || intent.metadata.blinkbox_budget_id !== order.budgetId ||
      intent.metadata.blinkbox_decision_id !== order.decisionId || intent.metadata.blinkbox_period_key !== order.periodKey ||
      intent.amount !== order.amountCents || intent.currency !== order.currency ||
      intent.customer !== order.stripeCustomerId || intent.payment_method !== order.stripePaymentMethodId ||
      !decision?.reviewedBy || !["approved", "order_created"].includes(decision.status) ||
      (order.stripePaymentIntentId && order.stripePaymentIntentId !== intent.id)) throw new Error("Payment ownership or amount mismatch");
  if (order.status !== "payment_pending") return;
  order.stripePaymentIntentId = intent.id;
  if (intent.status === "succeeded") {
    if (intent.amount_received !== order.amountCents) throw new Error("Incorrect received amount");
    finishGiftCharge(order, intent.id);
  } else if (intent.status === "canceled") {
    releaseBudgetReservation(order.id);
    order.status = "failed";
    decision.status = "order_created";
    const item = getState().catalog.find(candidate => candidate.id === order.itemId);
    if (item) item.stock += 1;
  }
  // requires_action, requires_payment_method, and processing remain pending.
  // Never release a reservation or create a second intent on ambiguous failures.
}

function finishGiftCharge(order: Order, intentId: string) {
  const idempotencyKey = `gift-charge:${order.id}`;
  if (getState().ledger.some(entry => entry.idempotencyKey === idempotencyKey)) return;
  if (!captureBudgetReservation(order.id)) throw new Error("Missing reserved budget");
  getState().ledger.push({ id: makeId("ledger"), userId: order.userId, orderId: order.id,
    budgetId: order.budgetId, periodKey: order.periodKey, type: "charge", amountCents: order.amountCents,
    stripePaymentIntentId: intentId, idempotencyKey, createdAt: nowIso() });
  order.stripePaymentIntentId = intentId;
  order.status = "manual_fulfillment";
  enqueueNotification({ id: `order:${order.id}`, userId: order.userId, subject: "Your surprise is being prepared", message: isProduction ? "Your approved gift payment was confirmed. Your surprise will be prepared next." : "Your approved test gift payment was confirmed in the BlinkBox staging environment. Your surprise will be prepared next." });
  const decision = getState().decisions.find(candidate => candidate.id === order.decisionId);
  if (decision) decision.status = "order_created";
}

export async function chargeGift(input: { userId: string; orderId: string; amountCents: number; budgetId: string; periodKey: string }) {
  const order = getState().orders.find(candidate => candidate.id === input.orderId);
  if (!order || order.userId !== input.userId || order.amountCents !== input.amountCents || order.budgetId !== input.budgetId || order.periodKey !== input.periodKey) throw new Error("Unknown approved order");
  if (order.status !== "payment_pending") return order.stripePaymentIntentId;
  const decision = getState().decisions.find(candidate => candidate.id === order.decisionId);
  if (!decision?.reviewedBy || decision.status !== "approved") throw new Error("Admin approval required");
  if (order.stripePaymentIntentId) {
    reconcileGiftPayment(order, await retrieveGiftPaymentIntent(order.stripePaymentIntentId));
    return order.stripePaymentIntentId;
  }
  requireUnpausedSchedule(order.userId);
  const budget = getLatestBudget(order.userId);
  const paymentMethod = getDefaultPaymentMethod(input.userId);
  const reservation = getState().budgetReservations.find(candidate => candidate.orderId === order.id && candidate.status === "reserved");
  if (!paymentMethod || !reservation || !budget || budget.status !== "active" || budget.id !== order.budgetId || (usesDatabase() && budget.paymentMethodId !== paymentMethod.id)) throw new Error("No active authorized budget reservation or payment method");
  if (paymentMethod.stripeCustomerId !== order.stripeCustomerId || paymentMethod.stripePaymentMethodId !== order.stripePaymentMethodId) throw new Error("Approved payment method changed; manual reconciliation required");
  // Stripe idempotency keys expire; an old unbound attempt must be reviewed manually.
  if (Date.now() - new Date(order.createdAt).getTime() > 23 * 3600 * 1000) throw new Error("Payment attempt requires manual reconciliation");
  try {
    const intent = await createPaymentIntent({ ...input, decisionId: order.decisionId, idempotencyKey: `gift-charge:${input.orderId}`, customerId: paymentMethod.stripeCustomerId, paymentMethodId: paymentMethod.stripePaymentMethodId });
    if ("metadata" in intent) reconcileGiftPayment(order, intent);
    else finishGiftCharge(order, intent.id);
    return intent.id;
  } catch (error) {
    // A declined card may include an authoritative PaymentIntent; keep its identity.
    const intent = (error as { payment_intent?: Stripe.PaymentIntent }).payment_intent;
    if (intent) reconcileGiftPayment(order, intent);
    throw error;
  }
}

export function reconcileGiftRefund(refund: Stripe.Refund) {
  if (!ownsStripeMetadata(refund.metadata)) return;
  const order = getState().orders.find(candidate => candidate.id === refund.metadata?.order);
  if (!order || refund.metadata?.blinkbox_user_id !== order.userId || refund.metadata?.blinkbox_budget_id !== order.budgetId || refund.payment_intent !== order.stripePaymentIntentId || refund.amount !== order.amountCents || refund.currency !== order.currency) throw new Error("Refund ownership mismatch");
  if (refund.status !== "succeeded" || order.status === "refunded") return;
  if (!["manual_fulfillment", "fulfilled", "paid"].includes(order.status)) throw new Error("Order is not refundable");
  const key = `gift-refund:${order.id}`;
  if (getState().ledger.some(entry => entry.idempotencyKey === key)) return;
  getState().ledger.push({ id: makeId("ledger"), userId: order.userId, orderId: order.id, budgetId: order.budgetId, periodKey: order.periodKey, type: "refund", amountCents: order.amountCents, stripePaymentIntentId: order.stripePaymentIntentId, idempotencyKey: key, createdAt: nowIso() });
  order.status = "refunded";
  enqueueNotification({ id: `refund:${order.id}`, userId: order.userId, subject: isProduction ? "Your payment was refunded" : "Your test payment was refunded", message: isProduction ? "Your BlinkBox gift payment was refunded. Refunds do not replenish your period budget." : "Your BlinkBox staging gift payment was refunded. No real payment was made." });
  // The existing consent policy explicitly does not restore budget room.
}
