import { stateContext, usesDatabase } from "./state-context";
import type { AppState } from "./types";

const now = new Date("2026-06-07T12:00:00.000Z").toISOString();

const initialState: AppState = {
  storefrontOpen: true,
  notifications: [],
  stripeEvents: [],
  users: [
    {
      id: "user_beta_1",
      email: "alex@example.com",
      name: "Alex Chen",
      role: "user",
      isAdmin: false,
      status: "verified",
      timezone: "America/Los_Angeles",
      aboutYourself: "Cozy surprises, tea, low-key games, and small desk upgrades.",
      emailVerifiedAt: now,
      lastLoginAt: now,
      createdAt: now
    },
    {
      id: "admin_1",
      email: "operator@blinkbox.test",
      name: "BlinkBox Operator",
      role: "admin",
      isAdmin: true,
      status: "verified",
      timezone: "America/Los_Angeles",
      emailVerifiedAt: now,
      lastLoginAt: now,
      createdAt: now
    }
  ],
  addresses: [
    {
      id: "addr_1",
      userId: "user_beta_1",
      recipientName: "Alex Chen",
      line1: "101 Market St",
      city: "San Francisco",
      state: "CA",
      zip: "94105",
      country: "US"
    }
  ],
  emailLoginTokens: [],
  termsAcceptances: [
    {
      id: "terms_general_1",
      userId: "user_beta_1",
      termsType: "general",
      version: "blinkbox-general-terms-v1",
      textHash: "demo-general-terms-hash-v1",
      acceptedAt: now,
      ipAddress: "127.0.0.1",
      userAgent: "blinkbox-local"
    },
    {
      id: "terms_budget_1",
      userId: "user_beta_1",
      termsType: "budget_payment",
      version: "blinkbox-budget-payment-v1",
      textHash: "demo-consent-hash-blinkbox-budget-payment-v1",
      acceptedAt: now,
      ipAddress: "127.0.0.1",
      userAgent: "blinkbox-local",
      subjectId: "budget_1"
    }
  ],
  budgets: [
    {
      id: "budget_1",
      userId: "user_beta_1",
      paymentMethodId: undefined,
      budgetAmountCents: 3500,
      currency: "usd",
      periodType: "monthly",
      periodIntervalCount: 1,
      periodAnchorAt: "2026-06-01T00:00:00.000Z",
      periodTimezone: "America/Los_Angeles",
      status: "active",
      consentVersion: "blinkbox-budget-payment-v1",
      consentTextHash: "demo-consent-hash-blinkbox-budget-payment-v1",
      acceptedAt: now,
      ipAddress: "127.0.0.1",
      userAgent: "blinkbox-local",
      createdAt: now
    }
  ],
  budgetPeriods: [
    {
      id: "period_1",
      budgetId: "budget_1",
      periodKey: "budget_1:2026-06",
      periodStart: "2026-06-01T00:00:00.000Z",
      periodEnd: "2026-07-01T00:00:00.000Z",
      usedAmountCents: 0,
      reservedAmountCents: 0,
      createdAt: now
    }
  ],
  budgetReservations: [],
  checkoutSetupSessions: [],
  paymentMethods: [],
  schedules: [
    {
      id: "sched_1",
      userId: "user_beta_1",
      cadence: "monthly",
      nextRunAt: "2026-06-07T12:00:00.000Z",
      paused: false
    }
  ],
  catalog: [
    {
      id: "gift_tea_kit",
      name: "Rainy Day Tea Kit",
      type: "physical",
      priceCents: 1800,
      stock: 8,
      category: "self-care",
      moodTags: ["cozy", "calm"],
      personalityTags: ["cozy", "thoughtful"],
      supplierNotes: "Manual purchase from curated local supplier.",
      active: true
    },
    {
      id: "gift_indie_game",
      name: "Indie Game Night Code",
      type: "digital",
      priceCents: 1200,
      stock: 20,
      category: "entertainment",
      moodTags: ["playful", "surprise"],
      personalityTags: ["chaos", "curious"],
      supplierNotes: "Manual digital key delivery.",
      active: true
    },
    {
      id: "gift_desk_bloom",
      name: "Desk Bloom Mini Plant",
      type: "physical",
      priceCents: 2400,
      stock: 5,
      category: "home",
      moodTags: ["fresh", "focus"],
      personalityTags: ["cozy", "bright"],
      supplierNotes: "Manual fulfilment, avoid extreme-weather shipping days.",
      active: true
    }
  ],
  decisions: [
    {
      id: "decision_1",
      userId: "user_beta_1",
      itemId: "gift_tea_kit",
      status: "pending_admin_review",
      reasoningText:
        "A calm, low-cost surprise that fits Alex's cozy preference and today's rainy context.",
      contextState: "Rain expected in San Francisco; active budget period surprise window is due.",
      riskFlags: [],
      createdAt: now
    }
  ],
  orders: [],
  ledger: [],
  feedback: [],
  support: []
};

declare global {
  var blinkboxState: AppState | undefined;
}

export function getState(): AppState {
  const scoped = stateContext.getStore();
  if (scoped) return scoped;
  if (usesDatabase()) throw new Error("Database request scope required");
  if (!globalThis.blinkboxState) {
    globalThis.blinkboxState = structuredClone(initialState);
  }
  globalThis.blinkboxState.emailLoginTokens ??= [];
  globalThis.blinkboxState.termsAcceptances ??= [];
  if (
    globalThis.blinkboxState.users.some((user) => user.id === "user_beta_1") &&
    !globalThis.blinkboxState.termsAcceptances.some(
      (acceptance) => acceptance.userId === "user_beta_1"
    )
  ) {
    globalThis.blinkboxState.termsAcceptances.push(...structuredClone(initialState.termsAcceptances));
  }
  for (const user of globalThis.blinkboxState.users) {
    user.status ??= user.email ? "verified" : "anonymous";
    user.isAdmin ??= user.role === "admin";
  }

  return globalThis.blinkboxState;
}

export function resetStateForTests() {
  globalThis.blinkboxState = structuredClone(initialState);
}
