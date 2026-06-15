import { getState } from "./mock-store";
import type { BudgetPeriod, BudgetPeriodType, BudgetReservation, PaymentBudget } from "./types";
import { addDays, makeId, nowIso } from "./utils";

const DEFAULT_CONSENT_VERSION = "blinkbox-budget-payment-v1";
const DEFAULT_CONSENT_HASH = "demo-consent-hash-blinkbox-budget-payment-v1";

export function getActiveBudget(userId: string) {
  return (
    getState().budgets.find((budget) => budget.userId === userId && budget.status === "active") ??
    null
  );
}

export function getLatestBudget(userId: string) {
  return [...getState().budgets].reverse().find((budget) => budget.userId === userId) ?? null;
}

export function getCurrentBudgetPeriod(userId: string, asOf = new Date()) {
  const budget = getActiveBudget(userId);
  if (!budget) return null;
  return ensureBudgetPeriod(budget, asOf);
}

export function getBudget(userId: string) {
  return getLatestBudget(userId);
}

export function getSpentThisCycle(userId: string) {
  const budget = getLatestBudget(userId);
  return budget ? budget.budgetAmountCents - getRemainingBudget(userId) : 0;
}

export function getRemainingBudget(userId: string) {
  const period = getCurrentBudgetPeriod(userId);
  const budget = getActiveBudget(userId);
  if (!period || !budget) return 0;
  return Math.max(
    0,
    budget.budgetAmountCents - period.usedAmountCents - period.reservedAmountCents
  );
}

export function updateBudget(input: {
  userId: string;
  budgetAmountCents: number;
  periodType?: BudgetPeriodType;
  periodIntervalCount?: number;
  paused: boolean;
}) {
  return upsertBudget({
    userId: input.userId,
    budgetAmountCents: input.budgetAmountCents,
    periodType: input.periodType ?? "monthly",
    periodIntervalCount: input.periodIntervalCount,
    status: input.paused ? "paused" : "active"
  });
}

export function upsertBudget(input: {
  userId: string;
  budgetAmountCents: number;
  periodType: BudgetPeriodType;
  periodIntervalCount?: number;
  periodAnchorAt?: string;
  periodTimezone?: string;
  status: "active" | "paused";
  ipAddress?: string;
  userAgent?: string;
}) {
  const state = getState();
  const existing = getLatestBudget(input.userId);
  const now = nowIso();
  const periodAnchorAt = input.periodAnchorAt ?? existing?.periodAnchorAt ?? now;
  const periodTimezone =
    input.periodTimezone ?? existing?.periodTimezone ?? "America/Los_Angeles";

  const nextValues = {
    budgetAmountCents: input.budgetAmountCents,
    currency: "usd" as const,
    periodType: input.periodType,
    periodIntervalCount: input.periodIntervalCount ?? 1,
    periodAnchorAt,
    periodTimezone,
    status: input.status,
    consentVersion: DEFAULT_CONSENT_VERSION,
    consentTextHash: DEFAULT_CONSENT_HASH,
    acceptedAt: now,
    ipAddress: input.ipAddress ?? "127.0.0.1",
    userAgent: input.userAgent ?? "blinkbox-local"
  };

  if (existing) {
    Object.assign(existing, nextValues);
    ensureBudgetPeriod(existing);
    return existing;
  }

  const budget: PaymentBudget = {
    id: `budget_${input.userId}`,
    userId: input.userId,
    ...nextValues,
    createdAt: now
  };
  state.budgets.push(budget);
  ensureBudgetPeriod(budget);
  return budget;
}

export function attachPaymentMethodToBudget(userId: string, paymentMethodId: string) {
  const budget = getLatestBudget(userId);
  if (!budget) return null;
  budget.paymentMethodId = paymentMethodId;
  return budget;
}

export function reserveBudgetForOrder(input: {
  userId: string;
  orderId: string;
  amountCents: number;
}) {
  const budget = getActiveBudget(input.userId);
  if (!budget) {
    throw new Error("User does not have an active payment budget");
  }

  const period = ensureBudgetPeriod(budget);
  const idempotencyKey = `budget-reserve:${input.orderId}`;
  const existing = getState().budgetReservations.find(
    (reservation) => reservation.idempotencyKey === idempotencyKey
  );

  if (existing) {
    return { budget, period, reservation: existing };
  }

  const remaining =
    budget.budgetAmountCents - period.usedAmountCents - period.reservedAmountCents;
  if (input.amountCents > remaining) {
    throw new Error("Gift exceeds remaining budget");
  }

  period.reservedAmountCents += input.amountCents;
  const reservation: BudgetReservation = {
    id: makeId("budgetres"),
    budgetId: budget.id,
    periodKey: period.periodKey,
    orderId: input.orderId,
    amountCents: input.amountCents,
    status: "reserved",
    idempotencyKey,
    expiresAt: addDays(new Date(), 1).toISOString(),
    createdAt: nowIso()
  };
  getState().budgetReservations.push(reservation);
  return { budget, period, reservation };
}

export function captureBudgetReservation(orderId: string) {
  const reservation = getState().budgetReservations.find(
    (candidate) => candidate.orderId === orderId && candidate.status === "reserved"
  );
  if (!reservation) return null;

  const period = getState().budgetPeriods.find(
    (candidate) =>
      candidate.budgetId === reservation.budgetId && candidate.periodKey === reservation.periodKey
  );
  if (!period) throw new Error("Budget period not found for reservation");

  period.reservedAmountCents = Math.max(0, period.reservedAmountCents - reservation.amountCents);
  period.usedAmountCents += reservation.amountCents;
  reservation.status = "captured";
  reservation.capturedAt = nowIso();
  return reservation;
}

export function releaseBudgetReservation(orderId: string) {
  const reservation = getState().budgetReservations.find(
    (candidate) => candidate.orderId === orderId && candidate.status === "reserved"
  );
  if (!reservation) return null;

  const period = getState().budgetPeriods.find(
    (candidate) =>
      candidate.budgetId === reservation.budgetId && candidate.periodKey === reservation.periodKey
  );
  if (period) {
    period.reservedAmountCents = Math.max(
      0,
      period.reservedAmountCents - reservation.amountCents
    );
  }
  reservation.status = "released";
  reservation.releasedAt = nowIso();
  return reservation;
}

function ensureBudgetPeriod(budget: PaymentBudget, asOf = new Date()): BudgetPeriod {
  const window = computePeriodWindow(budget, asOf);
  const existing = getState().budgetPeriods.find(
    (period) => period.budgetId === budget.id && period.periodKey === window.periodKey
  );
  if (existing) return existing;

  const period: BudgetPeriod = {
    id: makeId("period"),
    budgetId: budget.id,
    periodKey: window.periodKey,
    periodStart: window.periodStart,
    periodEnd: window.periodEnd,
    usedAmountCents: 0,
    reservedAmountCents: 0,
    createdAt: nowIso()
  };
  getState().budgetPeriods.push(period);
  return period;
}

function computePeriodWindow(budget: PaymentBudget, asOf: Date) {
  const anchor = new Date(budget.periodAnchorAt);
  const interval = Math.max(1, budget.periodIntervalCount);
  const dayLength = budget.periodType === "weekly" ? 7 * interval : interval;
  const monthLength = budget.periodType === "monthly" ? interval : 0;
  const start = new Date(anchor);

  if (budget.periodType === "monthly") {
    while (addMonths(start, monthLength) <= asOf) {
      start.setMonth(start.getMonth() + monthLength);
    }
    const end = addMonths(start, monthLength);
    return {
      periodKey: `${budget.id}:${start.toISOString().slice(0, 7)}`,
      periodStart: start.toISOString(),
      periodEnd: end.toISOString()
    };
  }

  while (addDays(start, dayLength) <= asOf) {
    start.setDate(start.getDate() + dayLength);
  }
  const end = addDays(start, dayLength);
  return {
    periodKey: `${budget.id}:${start.toISOString().slice(0, 10)}:${budget.periodType}`,
    periodStart: start.toISOString(),
    periodEnd: end.toISOString()
  };
}

function addMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}
