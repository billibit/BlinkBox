import { allowsGift } from "./preferences";
import { requireUnpausedSchedule, withinGiftFrequency } from "./schedule-service";
import { hasShippingAddress } from "./address-service";
import { requireOpenStorefront } from "./storefront-service";
import { getDefaultPaymentMethod } from "./payment-method-service";
import { findCatalogItem } from "./catalog-service";
import {
  getActiveBudget,
  getRemainingBudget,
  reserveBudgetForOrder
} from "./budget-service";
import { getState } from "./mock-store";
import { chargeGift } from "./payment-service";
import type { Order } from "./types";
import { makeId, nowIso } from "./utils";

export function listDecisions() {
  return getState().decisions;
}

export function getDecision(decisionId: string) {
  return getState().decisions.find((decision) => decision.id === decisionId) ?? null;
}

export function prepareDecisionApproval(decisionId: string, adminId: string) {
  requireOpenStorefront();
  const state = getState();
  if (!state.users.some(user => user.id === adminId && user.isAdmin && user.status === "verified")) throw new Error("Verified admin required");
  const decision = getDecision(decisionId);
  if (!decision) throw new Error("Decision not found");
  requireUnpausedSchedule(decision.userId);
  if (decision.status === "approved") {
    const existing = state.orders.find(order => order.decisionId === decision.id);
    if (existing?.status === "payment_pending") return existing;
  }
  if (decision.status !== "pending_admin_review") {
    throw new Error("Only pending decisions can be approved");
  }

  const item = findCatalogItem(decision.itemId);
  if (!item || !item.active || item.stock <= 0) {
    throw new Error("Gift item is unavailable");
  }

  const recipient = state.users.find(user => user.id === decision.userId);
  if (!recipient || !allowsGift(recipient, item)) throw new Error("Gift conflicts with current preferences");
  if (!withinGiftFrequency(recipient)) throw new Error("Gift frequency limit reached");
  if (item.type === "physical" && !hasShippingAddress(decision.userId)) throw new Error("Shipping address required before charge");
  if (!getActiveBudget(decision.userId)) {
    throw new Error("User does not have an active payment budget");
  }

  const method = getDefaultPaymentMethod(decision.userId);
  if (!method) throw new Error("Payment setup required");
  if (item.priceCents > getRemainingBudget(decision.userId)) {
    throw new Error("Gift exceeds remaining budget");
  }

  const orderId = makeId("order");
  const { budget, period } = reserveBudgetForOrder({
    userId: decision.userId,
    orderId,
    amountCents: item.priceCents
  });

  const order: Order = {
    id: orderId,
    userId: decision.userId,
    decisionId: decision.id,
    budgetId: budget.id,
    periodKey: period.periodKey,
    itemId: item.id,
    amountCents: item.priceCents,
    currency: "usd",
    stripeCustomerId: method.stripeCustomerId,
    stripePaymentMethodId: method.stripePaymentMethodId,
    status: "payment_pending" as const,
    createdAt: nowIso()
  };

  state.orders.push(order);
  item.stock -= 1;
  decision.status = "approved";
  decision.reviewedAt = nowIso();
  decision.reviewedBy = adminId;
  return order;
}

export async function chargeApprovedOrder(orderId: string) {
  requireOpenStorefront();
  const order = getState().orders.find(candidate => candidate.id === orderId);
  if (!order) throw new Error("Approved order not found");
  await chargeGift({ ...order, orderId: order.id });
  return order;
}

export async function approveDecision(decisionId: string, adminId: string) {
  const order = prepareDecisionApproval(decisionId, adminId);
  return chargeApprovedOrder(order.id);
}

export function rejectDecision(decisionId: string, adminId: string) {
  const decision = getDecision(decisionId);
  if (!decision) throw new Error("Decision not found");
  if (decision.status !== "pending_admin_review") {
    throw new Error("Only pending decisions can be rejected");
  }

  decision.status = "rejected";
  decision.reviewedAt = nowIso();
  decision.reviewedBy = adminId;
  return decision;
}
