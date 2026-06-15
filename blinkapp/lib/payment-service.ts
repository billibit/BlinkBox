import { getState } from "./mock-store";
import {
  attachPaymentMethodToBudget,
  captureBudgetReservation,
  getLatestBudget,
  releaseBudgetReservation
} from "./budget-service";
import { createPaymentIntent, createSetupSession, retrieveCompletedSetupSession } from "./stripe";
import type { User } from "./types";
import { makeId, nowIso } from "./utils";

export function getDefaultPaymentMethod(userId: string) {
  return (
    getState().paymentMethods.find(
      (method) => method.userId === userId && method.default && method.setupComplete
    ) ?? null
  );
}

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
}) {
  const session = await retrieveCompletedSetupSession(input.sessionId);
  if (session.userId !== input.userId) {
    throw new Error("Checkout session does not belong to the current user");
  }
  if (!session.stripePaymentMethodId) {
    throw new Error("Checkout session did not return a payment method");
  }

  return upsertSavedPaymentMethod({
    userId: input.userId,
    stripeCustomerId: session.stripeCustomerId,
    stripePaymentMethodId: session.stripePaymentMethodId,
    stripeSetupIntentId: session.stripeSetupIntentId
  });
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

export async function chargeGift(input: {
  userId: string;
  orderId: string;
  amountCents: number;
  budgetId: string;
  periodKey: string;
}) {
  const paymentMethod = getDefaultPaymentMethod(input.userId);
  if (!paymentMethod) {
    releaseBudgetReservation(input.orderId);
    throw new Error("User does not have a saved payment method");
  }

  const idempotencyKey = `gift-charge:${input.orderId}`;
  const existing = getState().ledger.find((entry) => entry.idempotencyKey === idempotencyKey);
  if (existing?.stripePaymentIntentId) {
    return existing.stripePaymentIntentId;
  }

  let intent;
  try {
    intent = await createPaymentIntent({
      userId: input.userId,
      amountCents: input.amountCents,
      idempotencyKey
    });
  } catch (error) {
    releaseBudgetReservation(input.orderId);
    throw error;
  }

  captureBudgetReservation(input.orderId);

  getState().ledger.push({
    id: makeId("ledger"),
    userId: input.userId,
    orderId: input.orderId,
    budgetId: input.budgetId,
    periodKey: input.periodKey,
    type: "charge",
    amountCents: input.amountCents,
    stripePaymentIntentId: intent.id,
    idempotencyKey,
    createdAt: nowIso()
  });

  return intent.id;
}
