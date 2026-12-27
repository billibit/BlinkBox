export type Role = "user" | "admin";

export type UserStatus = "anonymous" | "email_pending" | "verified";

export type GiftType = "physical" | "digital";

export type DecisionStatus =
  | "pending_admin_review"
  | "approved"
  | "rejected"
  | "order_created";

export type OrderStatus =
  | "payment_pending"
  | "paid"
  | "manual_fulfillment"
  | "fulfilled"
  | "failed"
  | "refunded";

export type LedgerEntryType = "charge" | "refund" | "adjustment";

export type BudgetStatus = "active" | "paused" | "canceled" | "expired";

export type BudgetPeriodType = "weekly" | "monthly" | "custom";

export type BudgetReservationStatus = "reserved" | "captured" | "released";

export type TermsType = "general" | "budget_payment";

export type User = {
  id: string;
  email?: string | null;
  pendingEmail?: string;
  name: string;
  role: Role;
  isAdmin: boolean;
  status: UserStatus;
  timezone: string;
  aboutYourself?: string;
  personality?: "cozy" | "curious" | "bright";
  giftFormat?: GiftType | "either";
  favoriteCategories?: string;
  blockedCategories?: string;
  maxMonthlyGifts?: number;
  minGiftDays?: number;
  maxGiftCents?: number;
  emailVerifiedAt?: string;
  lastLoginAt?: string;
  createdAt: string;
};

export type Address = {
  id: string;
  userId: string;
  recipientName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
};

export type CollectedShippingAddress = Omit<Address, "id" | "userId">;

export type EmailLoginToken = {
  id: string;
  userId: string;
  email: string;
  tokenHash: string;
  expiresAt: string;
  createdAt: string;
  usedAt?: string;
};

export type TermsAcceptance = {
  id: string;
  userId: string;
  termsType: TermsType;
  version: string;
  textHash: string;
  acceptedAt: string;
  ipAddress: string;
  userAgent: string;
  subjectId?: string;
};

export type PaymentBudget = {
  id: string;
  userId: string;
  paymentMethodId?: string;
  budgetAmountCents: number;
  currency: "usd";
  periodType: BudgetPeriodType;
  periodIntervalCount: number;
  periodAnchorAt: string;
  periodTimezone: string;
  status: BudgetStatus;
  consentVersion: string;
  consentTextHash: string;
  acceptedAt: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
};

export type BudgetPeriod = {
  id: string;
  budgetId: string;
  periodKey: string;
  periodStart: string;
  periodEnd: string;
  usedAmountCents: number;
  reservedAmountCents: number;
  createdAt: string;
};

export type BudgetReservation = {
  id: string;
  budgetId: string;
  periodKey: string;
  orderId: string;
  amountCents: number;
  status: BudgetReservationStatus;
  idempotencyKey: string;
  expiresAt: string;
  createdAt: string;
  capturedAt?: string;
  releasedAt?: string;
};

export type PaymentMethod = {
  id: string;
  userId: string;
  stripeCustomerId: string;
  stripePaymentMethodId: string;
  stripeSetupIntentId?: string;
  stripeMandateId?: string;
  default: boolean;
  setupComplete: boolean;
};

export type CheckoutSetupSession = {
  id: string;
  userId: string;
  budgetId?: string;
  stripeCustomerId: string;
  stripeSetupIntentId?: string;
  stripePaymentMethodId?: string;
  provider: "stripe_checkout" | "demo_checkout";
  url: string;
  status: "created" | "complete" | "failed";
  shippingAddress?: CollectedShippingAddress;
  customerEmail?: string;
  createdAt: string;
  consentAcceptedAt?: string;
};

export type GiftSchedule = {
  id: string;
  userId: string;
  cadence: BudgetPeriodType;
  nextRunAt: string;
  lastRunAt?: string;
  paused: boolean;
};

export type GiftItem = {
  id: string;
  name: string;
  type: GiftType;
  priceCents: number;
  stock: number;
  category: string;
  moodTags: string[];
  personalityTags: string[];
  supplierNotes: string;
  active: boolean;
};

export type Decision = {
  id: string;
  userId: string;
  itemId: string;
  status: DecisionStatus;
  reasoningText: string;
  contextState: string;
  riskFlags: string[];
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
};

export type Order = {
  id: string;
  userId: string;
  decisionId: string;
  budgetId: string;
  periodKey: string;
  itemId: string;
  amountCents: number;
  currency: "usd";
  status: OrderStatus;
  stripePaymentIntentId?: string;
  stripeCustomerId?: string;
  stripePaymentMethodId?: string;
  trackingCode?: string;
  fulfillmentNotes?: string;
  deliveryMessage?: string;
  createdAt: string;
  fulfilledAt?: string;
};

export type LedgerEntry = {
  id: string;
  userId: string;
  orderId?: string;
  budgetId?: string;
  periodKey?: string;
  type: LedgerEntryType;
  amountCents: number;
  stripePaymentIntentId?: string;
  idempotencyKey: string;
  createdAt: string;
};

export type Feedback = {
  id: string;
  orderId: string;
  rating: number;
  liked: boolean;
  comment: string;
  createdAt: string;
};

export type SupportRequest = {
  id: string;
  userId: string;
  orderId?: string;
  type: "refund" | "replacement" | "question";
  status: "open" | "resolved";
  message: string;
  resolution?: string;
  createdAt: string;
};

export type Notification = { id: string; userId: string; subject: string; message: string; status: "pending" | "sent"; createdAt: string; sentAt?: string };

export type AppState = {
  notifications: Notification[];
  storefrontOpen: boolean;
  storefrontUpdatedBy?: string;
  stripeEvents: { id: string; type: string; createdAt: string }[];
  users: User[];
  addresses: Address[];
  emailLoginTokens: EmailLoginToken[];
  termsAcceptances: TermsAcceptance[];
  budgets: PaymentBudget[];
  budgetPeriods: BudgetPeriod[];
  budgetReservations: BudgetReservation[];
  checkoutSetupSessions: CheckoutSetupSession[];
  paymentMethods: PaymentMethod[];
  schedules: GiftSchedule[];
  catalog: GiftItem[];
  decisions: Decision[];
  orders: Order[];
  ledger: LedgerEntry[];
  feedback: Feedback[];
  support: SupportRequest[];
};
