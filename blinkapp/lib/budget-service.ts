import { stateContext } from "./state-context";
import { getState } from "./mock-store";
import postgres from "postgres";
import { env } from "./env";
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

export function getBudgetPeriod(budget: PaymentBudget, asOf = new Date()) {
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
  consentVersion?: string;
  consentTextHash?: string;
  acceptedAt?: string;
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
    consentVersion: input.consentVersion ?? DEFAULT_CONSENT_VERSION,
    consentTextHash: input.consentTextHash ?? DEFAULT_CONSENT_HASH,
    acceptedAt: input.acceptedAt ?? now,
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

export async function persistBudgetToDatabase(input: {
  user: {
    id: string;
    email?: string | null;
    name: string;
    role: "user" | "admin";
    isAdmin?: boolean;
    status?: "anonymous" | "email_pending" | "verified";
    timezone: string;
    aboutYourself?: string;
    pendingEmail?: string;
    emailVerifiedAt?: string;
    lastLoginAt?: string;
    createdAt: string;
  };
  budget: PaymentBudget;
  period: BudgetPeriod;
}) {
  if (stateContext.getStore() || process.env.BLINKBOX_USE_DEMO_STRIPE_CHECKOUT === "1" || process.env.VITEST === "true") return;
  const databaseUrl = env.POSTGRES_URL ?? process.env.BLINKBOX_POSTGRES_URL;
  if (!databaseUrl) {
    throw new Error("POSTGRES_URL or BLINKBOX_POSTGRES_URL is required to persist budgets");
  }

  const sql = postgres(databaseUrl, { max: 1 });
  const paymentMethod = input.budget.paymentMethodId
    ? getState().paymentMethods.find((method) => method.id === input.budget.paymentMethodId)
    : null;
  const shippingAddress = getState().addresses.find((address) => address.userId === input.user.id);

  try {
    await sql.begin(async (tx) => {
      await tx`
        insert into users (
          id,
          email,
          name,
          role,
          is_admin,
          status,
          pending_email,
          timezone,
          about_yourself,
          email_verified_at,
          last_login_at,
          created_at
        )
        values (
          ${input.user.id},
          ${input.user.email ?? null},
          ${input.user.name},
          ${input.user.role},
          ${input.user.isAdmin ?? false},
          ${input.user.status ?? "anonymous"},
          ${input.user.pendingEmail ?? null},
          ${input.user.timezone},
          ${input.user.aboutYourself ?? null},
          ${input.user.emailVerifiedAt ? new Date(input.user.emailVerifiedAt) : null},
          ${input.user.lastLoginAt ? new Date(input.user.lastLoginAt) : null},
          ${new Date(input.user.createdAt)}
        )
        on conflict (id) do update set
          email = excluded.email,
          name = excluded.name,
          role = excluded.role,
          is_admin = excluded.is_admin,
          status = excluded.status,
          pending_email = excluded.pending_email,
          about_yourself = excluded.about_yourself,
          email_verified_at = excluded.email_verified_at,
          last_login_at = excluded.last_login_at,
          timezone = excluded.timezone
      `;

      if (paymentMethod) {
        await tx`
          insert into payment_methods (
            id,
            user_id,
            stripe_customer_id,
            stripe_payment_method_id,
            stripe_setup_intent_id,
            stripe_mandate_id,
            is_default,
            setup_complete
          )
          values (
            ${paymentMethod.id},
            ${paymentMethod.userId},
            ${paymentMethod.stripeCustomerId},
            ${paymentMethod.stripePaymentMethodId},
            ${paymentMethod.stripeSetupIntentId ?? null},
            ${paymentMethod.stripeMandateId ?? null},
            ${paymentMethod.default},
            ${paymentMethod.setupComplete}
          )
          on conflict (id) do update set
            stripe_customer_id = excluded.stripe_customer_id,
            stripe_payment_method_id = excluded.stripe_payment_method_id,
            stripe_setup_intent_id = excluded.stripe_setup_intent_id,
            stripe_mandate_id = excluded.stripe_mandate_id,
            is_default = excluded.is_default,
            setup_complete = excluded.setup_complete
        `;
      }

      if (shippingAddress) {
        await tx`
          insert into addresses (
            id,
            user_id,
            recipient_name,
            line1,
            line2,
            city,
            state,
            zip,
            country
          )
          values (
            ${shippingAddress.id},
            ${shippingAddress.userId},
            ${shippingAddress.recipientName},
            ${shippingAddress.line1},
            ${shippingAddress.line2 ?? null},
            ${shippingAddress.city},
            ${shippingAddress.state},
            ${shippingAddress.zip},
            ${shippingAddress.country}
          )
          on conflict (id) do update set
            recipient_name = excluded.recipient_name,
            line1 = excluded.line1,
            line2 = excluded.line2,
            city = excluded.city,
            state = excluded.state,
            zip = excluded.zip,
            country = excluded.country
        `;
      }

      await tx`
        insert into payment_budgets (
          id,
          user_id,
          payment_method_id,
          budget_amount_cents,
          currency,
          period_type,
          period_interval_count,
          period_anchor_at,
          period_timezone,
          status,
          consent_version,
          consent_text_hash,
          accepted_at,
          ip_address,
          user_agent,
          created_at
        )
        values (
          ${input.budget.id},
          ${input.budget.userId},
          ${paymentMethod ? paymentMethod.id : null},
          ${input.budget.budgetAmountCents},
          ${input.budget.currency},
          ${input.budget.periodType},
          ${input.budget.periodIntervalCount},
          ${new Date(input.budget.periodAnchorAt)},
          ${input.budget.periodTimezone},
          ${input.budget.status},
          ${input.budget.consentVersion},
          ${input.budget.consentTextHash},
          ${new Date(input.budget.acceptedAt)},
          ${input.budget.ipAddress},
          ${input.budget.userAgent},
          ${new Date(input.budget.createdAt)}
        )
        on conflict (id) do update set
          payment_method_id = excluded.payment_method_id,
          budget_amount_cents = excluded.budget_amount_cents,
          currency = excluded.currency,
          period_type = excluded.period_type,
          period_interval_count = excluded.period_interval_count,
          period_anchor_at = excluded.period_anchor_at,
          period_timezone = excluded.period_timezone,
          status = excluded.status,
          consent_version = excluded.consent_version,
          consent_text_hash = excluded.consent_text_hash,
          accepted_at = excluded.accepted_at,
          ip_address = excluded.ip_address,
          user_agent = excluded.user_agent
      `;

      await tx`
        insert into budget_periods (
          id,
          budget_id,
          period_key,
          period_start,
          period_end,
          used_amount_cents,
          reserved_amount_cents,
          created_at
        )
        values (
          ${input.period.id},
          ${input.period.budgetId},
          ${input.period.periodKey},
          ${new Date(input.period.periodStart)},
          ${new Date(input.period.periodEnd)},
          ${input.period.usedAmountCents},
          ${input.period.reservedAmountCents},
          ${new Date(input.period.createdAt)}
        )
        on conflict (id) do update set
          period_key = excluded.period_key,
          period_start = excluded.period_start,
          period_end = excluded.period_end,
          used_amount_cents = excluded.used_amount_cents,
          reserved_amount_cents = excluded.reserved_amount_cents
      `;
    });
  } finally {
    await sql.end();
  }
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
