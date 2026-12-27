import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  varchar
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["user", "admin"]);
export const userStatusEnum = pgEnum("user_status", ["anonymous", "email_pending", "verified"]);
export const termsTypeEnum = pgEnum("terms_type", ["general", "budget_payment"]);
export const giftTypeEnum = pgEnum("gift_type", ["physical", "digital"]);
export const decisionStatusEnum = pgEnum("decision_status", [
  "pending_admin_review",
  "approved",
  "rejected",
  "order_created"
]);
export const orderStatusEnum = pgEnum("order_status", [
  "payment_pending",
  "paid",
  "manual_fulfillment",
  "fulfilled",
  "failed",
  "refunded"
]);
export const budgetStatusEnum = pgEnum("budget_status", [
  "active",
  "paused",
  "canceled",
  "expired"
]);
export const budgetPeriodTypeEnum = pgEnum("budget_period_type", [
  "weekly",
  "monthly",
  "custom"
]);
export const budgetReservationStatusEnum = pgEnum("budget_reservation_status", [
  "reserved",
  "captured",
  "released"
]);

export const users = pgTable("users", {
  id: varchar("id", { length: 64 }).primaryKey(),
  email: varchar("email", { length: 255 }).unique(),
  pendingEmail: varchar("pending_email", { length: 255 }),
  name: varchar("name", { length: 255 }).notNull(),
  role: roleEnum("role").notNull().default("user"),
  isAdmin: boolean("is_admin").notNull().default(false),
  status: userStatusEnum("status").notNull().default("anonymous"),
  timezone: varchar("timezone", { length: 100 }).notNull().default("America/Los_Angeles"),
  aboutYourself: text("about_yourself"),
  personality: text("personality"),
  giftFormat: text("gift_format"),
  favoriteCategories: text("favorite_categories"),
  blockedCategories: text("blocked_categories"),
  maxMonthlyGifts: integer("max_monthly_gifts"),
  minGiftDays: integer("min_gift_days"),
  maxGiftCents: integer("max_gift_cents"),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const addresses = pgTable("addresses", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id),
  recipientName: varchar("recipient_name", { length: 255 }).notNull(),
  line1: varchar("line1", { length: 255 }).notNull(),
  line2: varchar("line2", { length: 255 }),
  city: varchar("city", { length: 120 }).notNull(),
  state: varchar("state", { length: 60 }).notNull(),
  zip: varchar("zip", { length: 30 }).notNull(),
  country: varchar("country", { length: 2 }).notNull().default("US")
});

export const emailLoginTokens = pgTable("email_login_tokens", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id),
  email: varchar("email", { length: 255 }).notNull(),
  tokenHash: varchar("token_hash", { length: 255 }).notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  usedAt: timestamp("used_at", { withTimezone: true })
});

export const termsAcceptances = pgTable("terms_acceptances", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id),
  termsType: termsTypeEnum("terms_type").notNull(),
  version: varchar("version", { length: 120 }).notNull(),
  textHash: varchar("text_hash", { length: 255 }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull(),
  ipAddress: varchar("ip_address", { length: 80 }).notNull(),
  userAgent: text("user_agent").notNull(),
  subjectId: varchar("subject_id", { length: 64 })
});

export const paymentMethods = pgTable("payment_methods", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id),
  stripeCustomerId: varchar("stripe_customer_id", { length: 255 }).notNull(),
  stripePaymentMethodId: varchar("stripe_payment_method_id", { length: 255 }).notNull(),
  stripeSetupIntentId: varchar("stripe_setup_intent_id", { length: 255 }),
  stripeMandateId: varchar("stripe_mandate_id", { length: 255 }),
  isDefault: boolean("is_default").notNull().default(true),
  setupComplete: boolean("setup_complete").notNull().default(false)
});

export const paymentBudgets = pgTable("payment_budgets", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id),
  paymentMethodId: varchar("payment_method_id", { length: 64 }).references(() => paymentMethods.id),
  budgetAmountCents: integer("budget_amount_cents").notNull(),
  currency: varchar("currency", { length: 3 }).notNull().default("usd"),
  periodType: budgetPeriodTypeEnum("period_type").notNull(),
  periodIntervalCount: integer("period_interval_count").notNull().default(1),
  periodAnchorAt: timestamp("period_anchor_at", { withTimezone: true }).notNull(),
  periodTimezone: varchar("period_timezone", { length: 100 }).notNull(),
  status: budgetStatusEnum("status").notNull().default("active"),
  consentVersion: varchar("consent_version", { length: 120 }).notNull(),
  consentTextHash: varchar("consent_text_hash", { length: 255 }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull(),
  ipAddress: varchar("ip_address", { length: 80 }).notNull(),
  userAgent: text("user_agent").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const budgetPeriods = pgTable("budget_periods", {
  id: varchar("id", { length: 64 }).primaryKey(),
  budgetId: varchar("budget_id", { length: 64 })
    .notNull()
    .references(() => paymentBudgets.id),
  periodKey: varchar("period_key", { length: 120 }).notNull(),
  periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
  periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
  usedAmountCents: integer("used_amount_cents").notNull().default(0),
  reservedAmountCents: integer("reserved_amount_cents").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const budgetReservations = pgTable("budget_reservations", {
  id: varchar("id", { length: 64 }).primaryKey(),
  budgetId: varchar("budget_id", { length: 64 })
    .notNull()
    .references(() => paymentBudgets.id),
  periodKey: varchar("period_key", { length: 120 }).notNull(),
  orderId: varchar("order_id", { length: 64 }).notNull(),
  amountCents: integer("amount_cents").notNull(),
  status: budgetReservationStatusEnum("status").notNull().default("reserved"),
  idempotencyKey: varchar("idempotency_key", { length: 255 }).notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  capturedAt: timestamp("captured_at", { withTimezone: true }),
  releasedAt: timestamp("released_at", { withTimezone: true })
});

export const giftSchedules = pgTable("gift_schedules", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id),
  cadence: varchar("cadence", { length: 20 }).notNull().default("monthly"),
  nextRunAt: timestamp("next_run_at", { withTimezone: true }).notNull(),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  paused: boolean("paused").notNull().default(false)
});

export const giftItems = pgTable("gift_items", {
  id: varchar("id", { length: 64 }).primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  type: giftTypeEnum("type").notNull(),
  priceCents: integer("price_cents").notNull(),
  stock: integer("stock").notNull(),
  category: varchar("category", { length: 120 }).notNull(),
  moodTags: text("mood_tags").notNull(),
  personalityTags: text("personality_tags").notNull(),
  supplierNotes: text("supplier_notes").notNull(),
  active: boolean("active").notNull().default(true)
});

export const decisions = pgTable("decisions", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id),
  itemId: varchar("item_id", { length: 64 })
    .notNull()
    .references(() => giftItems.id),
  status: decisionStatusEnum("status").notNull().default("pending_admin_review"),
  reasoningText: text("reasoning_text").notNull(),
  contextState: text("context_state").notNull(),
  riskFlags: text("risk_flags").notNull().default("[]"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewedBy: varchar("reviewed_by", { length: 64 })
});

export const orders = pgTable("orders", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id),
  decisionId: varchar("decision_id", { length: 64 })
    .notNull()
    .references(() => decisions.id),
  budgetId: varchar("budget_id", { length: 64 })
    .notNull()
    .references(() => paymentBudgets.id),
  periodKey: varchar("period_key", { length: 120 }).notNull(),
  itemId: varchar("item_id", { length: 64 })
    .notNull()
    .references(() => giftItems.id),
  amountCents: integer("amount_cents").notNull(),
  currency: varchar("currency", { length: 3 }).notNull().default("usd"),
  status: orderStatusEnum("status").notNull().default("payment_pending"),
  stripePaymentIntentId: varchar("stripe_payment_intent_id", { length: 255 }),
  stripeCustomerId: varchar("stripe_customer_id", { length: 255 }),
  stripePaymentMethodId: varchar("stripe_payment_method_id", { length: 255 }),
  trackingCode: varchar("tracking_code", { length: 255 }),
  fulfillmentNotes: text("fulfillment_notes"),
  deliveryMessage: text("delivery_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  fulfilledAt: timestamp("fulfilled_at", { withTimezone: true })
});

export const ledgerEntries = pgTable("ledger_entries", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 })
    .notNull()
    .references(() => users.id),
  orderId: varchar("order_id", { length: 64 }).references(() => orders.id),
  budgetId: varchar("budget_id", { length: 64 }).references(() => paymentBudgets.id),
  periodKey: varchar("period_key", { length: 120 }),
  type: varchar("type", { length: 40 }).notNull(),
  amountCents: integer("amount_cents").notNull(),
  stripePaymentIntentId: varchar("stripe_payment_intent_id", { length: 255 }),
  idempotencyKey: varchar("idempotency_key", { length: 255 }).notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const storefrontSettings = pgTable("storefront_settings", {
  id: varchar("id", { length: 16 }).primaryKey(), isOpen: boolean("is_open").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: varchar("updated_by", { length: 64 }).references(() => users.id)
});
export const checkoutSetupSessions = pgTable("checkout_setup_sessions", {
  id: varchar("id", { length: 255 }).primaryKey(), userId: varchar("user_id", { length: 64 }).notNull().references(() => users.id),
  budgetId: varchar("budget_id", { length: 64 }).references(() => paymentBudgets.id), stripeCustomerId: varchar("stripe_customer_id", { length: 255 }).notNull(),
  stripeSetupIntentId: varchar("stripe_setup_intent_id", { length: 255 }), stripePaymentMethodId: varchar("stripe_payment_method_id", { length: 255 }),
  provider: varchar("provider", { length: 32 }).notNull(), url: text("url").notNull(), status: varchar("status", { length: 16 }).notNull(),
  shippingAddress: jsonb("shipping_address"), customerEmail: varchar("customer_email", { length: 255 }), consentAcceptedAt: timestamp("consent_accepted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});
export const feedback = pgTable("feedback", {
  id: varchar("id", { length: 64 }).primaryKey(), orderId: varchar("order_id", { length: 64 }).notNull().references(() => orders.id),
  rating: integer("rating").notNull(), liked: boolean("liked").notNull(), comment: text("comment").notNull(), createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});
export const supportRequests = pgTable("support_requests", {
  id: varchar("id", { length: 64 }).primaryKey(), userId: varchar("user_id", { length: 64 }).notNull().references(() => users.id),
  orderId: varchar("order_id", { length: 64 }).references(() => orders.id), type: varchar("type", { length: 20 }).notNull(), status: varchar("status", { length: 20 }).notNull(),
  message: text("message").notNull(), resolution: text("resolution"), createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});
export const stripeEvents = pgTable("stripe_events", {
  id: varchar("id", { length: 255 }).primaryKey(), type: varchar("type", { length: 100 }).notNull(), createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const notifications = pgTable("notifications", {
  id: varchar("id", { length: 255 }).primaryKey(), userId: varchar("user_id", { length: 64 }).notNull().references(() => users.id),
  subject: text("subject").notNull(), message: text("message").notNull(), status: varchar("status", { length: 16 }).notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(), sentAt: timestamp("sent_at", { withTimezone: true })
});
