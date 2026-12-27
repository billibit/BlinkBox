import type { User } from "./types";
import { allowsGift, giftScore } from "./preferences";
import { requireOpenStorefront } from "./storefront-service";
import { getDefaultPaymentMethod } from "./payment-method-service";
import { getShippingAddress } from "./address-service";
import { usesDatabase } from "./state-context";
import { getActiveBudget, getRemainingBudget } from "./budget-service";
import { getState } from "./mock-store";
import { addDays, currency, makeId, nextRandomMonthlyDate, nowIso } from "./utils";

export function requireUnpausedSchedule(userId: string) {
  if (getState().schedules.some(row => row.userId === userId && row.paused)) {
    throw new Error("Gift schedule is paused by an administrator");
  }
}

export function withinGiftFrequency(user: User, asOf = new Date()) {
  if (!user.maxMonthlyGifts && !user.minGiftDays) return true;
  const month = new Intl.DateTimeFormat("en-US", {
    year: "numeric", month: "2-digit", timeZone: user.timezone
  });
  const current = month.format(asOf);
  let count = 0;
  for (const order of getState().orders) {
    if (order.userId !== user.id || order.status === "failed") continue;
    const approved = new Date(order.createdAt);
    if (user.minGiftDays && asOf.getTime() - approved.getTime() < user.minGiftDays * 86400000) return false;
    if (month.format(approved) === current) count++;
  }
  return !user.maxMonthlyGifts || count < user.maxMonthlyGifts;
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

    if (!withinGiftFrequency(user, asOf)) {
      schedule.nextRunAt = addDays(asOf, 1).toISOString();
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
      reasoningText: giftScore(user, item)
        ? `${item.name} matches a stated preference or the ${user.personality ?? "cozy"} companion style.`
        : `${item.name} is an available ${item.type} gift within the configured limits.`,
      contextState: `Due ${schedule.nextRunAt}. Selected ${item.category} at ${currency(item.priceCents)} with ${currency(getRemainingBudget(user.id))} remaining.`,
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

function nextDecisionDate(asOf: Date, budget: ReturnType<typeof getActiveBudget>) {
  if (!budget) return nextRandomMonthlyDate(asOf);
  const count = budget.periodIntervalCount;
  // Spread subsequent runs across a day without shortening the selected cadence.
  asOf = new Date(asOf.getTime() + Math.floor(Math.random() * 86400000));
  if (budget.periodType === "weekly") return addDays(asOf, 7 * count).toISOString();
  if (budget.periodType === "custom") return addDays(asOf, count).toISOString();
  const next = new Date(asOf); next.setMonth(next.getMonth() + count); return next.toISOString();
}
