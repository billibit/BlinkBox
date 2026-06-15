import { getState } from "./mock-store";
import {
  attachPaymentMethodToBudget,
  captureBudgetReservation,
  releaseBudgetReservation
} from "./budget-service";
import { createPaymentIntent, createSetupSession } from "./stripe";
import { makeId, nowIso } from "./utils";

export function getDefaultPaymentMethod(userId: string) {
  return (
    getState().paymentMethods.find(
      (method) => method.userId === userId && method.default && method.setupComplete
    ) ?? null
  );
}

export async function startPaymentSetup(userId: string) {
  return createSetupSession(userId);
}

export function completeDemoPaymentSetup(userId: string) {
  const state = getState();
  const existing = state.paymentMethods.find((method) => method.userId === userId && method.default);
  if (existing) {
    existing.setupComplete = true;
    attachPaymentMethodToBudget(userId, existing.id);
    return existing;
  }

  const method = {
    id: makeId("pm_ref"),
    userId,
    stripeCustomerId: `cus_demo_${userId}`,
    stripePaymentMethodId: `pm_demo_${userId}`,
    stripeSetupIntentId: makeId("seti_demo"),
    default: true,
    setupComplete: true
  };
  state.paymentMethods.push(method);
  attachPaymentMethodToBudget(userId, method.id);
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
