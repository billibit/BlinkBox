import { allowsGift, giftScore } from "./preferences";
import { requireOpenStorefront } from "./storefront-service";
import { getDefaultPaymentMethod } from "./payment-method-service";
import { getShippingAddress } from "./address-service";
import { usesDatabase } from "./state-context";
import { findCatalogItem } from "./catalog-service";
import { getActiveBudget, getRemainingBudget } from "./budget-service";
import { getState } from "./mock-store";
import { addDays, makeId, nextRandomMonthlyDate, nowIso } from "./utils";

export function requireUnpausedSchedule(userId: string) {
  if (getState().schedules.some(row => row.userId === userId && row.paused)) {
    throw new Error("Gift schedule is paused by an administrator");
  }
}

export function listDueSchedules(asOf = new Date()) {
  return getState().schedules.filter(
    (schedule) => !schedule.paused && new Date(schedule.nextRunAt).getTime() <= asOf.getTime()
  );
}

export function runDueSchedules(asOf = new Date()) {
  requireOpenStorefront();
  const state = getState();
  const created = [];

  for (const schedule of listDueSchedules(asOf)) {
    const user = state.users.find((candidate) => candidate.id === schedule.userId);
    const budget = getActiveBudget(schedule.userId);
    const hasPending = state.decisions.some(
      (decision) =>
        decision.userId === schedule.userId && (decision.status === "pending_admin_review" || decision.status === "approved")
    );

    if (!user || !budget || hasPending || (usesDatabase() && !getDefaultPaymentMethod(user.id))) {
      schedule.nextRunAt = nextDecisionDate(asOf, budget);
      continue;
    }

    const dislikedItems = new Set(state.feedback.filter(feedback => !feedback.liked || feedback.rating <= 2).map(feedback => state.orders.find(order => order.id === feedback.orderId && order.userId === user.id)?.itemId).filter(Boolean));
    const item = state.catalog.filter(
      (candidate) =>
        candidate.active && allowsGift(user, candidate) &&
        !dislikedItems.has(candidate.id) &&
        candidate.stock > 0 &&
        (candidate.type === "digital" || !usesDatabase() || !!getShippingAddress(schedule.userId)) &&
        candidate.priceCents <= getRemainingBudget(schedule.userId)
    ).sort((a,b) => giftScore(user, b) - giftScore(user, a) || a.priceCents - b.priceCents)[0];

    if (!item) {
      schedule.nextRunAt = nextDecisionDate(asOf, budget);
      continue;
    }

    const decision = {
      id: makeId("decision"),
      userId: schedule.userId,
      itemId: item.id,
      status: "pending_admin_review" as const,
      reasoningText: buildReasoning(item.id),
      contextState: "Configured budget period surprise window is due; ranked available gifts using stated preferences, prior feedback, shipping readiness and remaining budget.",
      riskFlags: [],
      createdAt: nowIso()
    };

    state.decisions.push(decision);
    schedule.lastRunAt = nowIso();
    schedule.nextRunAt = nextDecisionDate(asOf, budget);
    created.push(decision);
  }

  return created;
}

function buildReasoning(itemId: string) {
  const item = findCatalogItem(itemId);
  return item
    ? `${item.name} fits the user's remaining budget and keeps the surprise thoughtful and low-risk.`
    : "Gift candidate fits the user's remaining budget and safety guardrails.";
}

function nextDecisionDate(asOf: Date, budget: ReturnType<typeof getActiveBudget>) {
  if (!budget) return nextRandomMonthlyDate(asOf);
  const count = budget.periodIntervalCount;
  if (budget.periodType === "weekly") return addDays(asOf, 7 * count).toISOString();
  if (budget.periodType === "custom") return addDays(asOf, count).toISOString();
  const next = new Date(asOf); next.setMonth(next.getMonth() + count); return next.toISOString();
}
