import Stripe from "stripe";
import { usesDatabase } from "./state-context";
import { env, isProduction } from "./env";
import { getState } from "./mock-store";
import type {
  CheckoutSetupSession,
  CollectedShippingAddress,
  PaymentBudget,
  User
} from "./types";
import { makeId, nowIso } from "./utils";

let stripeClient: Stripe | null = null;
export const stripeTags = { store: isProduction ? "blinkbox-production" : "blinkbox-preview", business: "BlinkBox", channel: "gift" } as const;
export function ownsStripeMetadata(metadata: Stripe.Metadata | null | undefined): metadata is Stripe.Metadata {
  return metadata?.store === stripeTags.store && metadata.business === stripeTags.business && metadata.channel === stripeTags.channel;
}

function getStripeClient() {
  const key = env.STRIPE_SECRET_KEY;
  if (isProduction) {
    if (!key?.startsWith("rk_live_") || !env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_") ||
        process.env.BLINKBOX_USE_DEMO_STRIPE_CHECKOUT === "1") throw new Error("Live Stripe configuration required");
  } else if ((usesDatabase() || key) && !/^(sk|rk)_test_/.test(key ?? "")) {
    throw new Error("Live Stripe payments disabled outside production");
  }
  if (
    !env.STRIPE_SECRET_KEY ||
    process.env.VITEST === "true" ||
    process.env.BLINKBOX_USE_DEMO_STRIPE_CHECKOUT === "1"
  ) {
    return null;
  }

  stripeClient ??= new Stripe(env.STRIPE_SECRET_KEY, { maxNetworkRetries: 1, timeout: 15000 });
  return stripeClient;
}

let verifiedStripeClient: Stripe | null = null;
async function verifiedStripe() {
  const stripe = getStripeClient();
  if (stripe && verifiedStripeClient !== stripe) {
    if (!env.STRIPE_ACCOUNT_ID) throw new Error("Expected Stripe account ID required");
    const account = await stripe.accounts.retrieve();
    if (account.id !== env.STRIPE_ACCOUNT_ID) throw new Error("Stripe account mismatch");
    verifiedStripeClient = stripe;
  }
  return stripe;
}

function originFromRequestUrl(requestUrl: string) {
  const url = new URL(requestUrl);
  return `${url.protocol}//${url.host}`;
}

function getExistingStripeCustomerId(userId: string) {
  const customerId = getState().paymentMethods.find(
    (method) => method.userId === userId && method.default
  )?.stripeCustomerId;

  return customerId && !customerId.startsWith("cus_demo") ? customerId : null;
}

export async function createSetupSession(input: {
  user: User;
  budget: PaymentBudget | null;
  requestUrl: string;
}) {
  const stripe = await verifiedStripe();
  const origin = originFromRequestUrl(input.requestUrl);

  if (!stripe) {
    if (usesDatabase()) throw new Error("Stripe configuration required");
    return createDemoCheckoutSession({
      userId: input.user.id,
      budgetId: input.budget?.id,
      origin
    });
  }

  const customerId =
    getExistingStripeCustomerId(input.user.id) ??
    (
      await stripe.customers.create(
        {
          email: input.user.email ?? input.user.pendingEmail,
          name: input.user.name,
          metadata: {
            ...stripeTags,
            blinkbox_user_id: input.user.id
          }
        },
        {
          idempotencyKey: `blinkbox-customer:${input.user.id}`
        }
      )
    ).id;

  const session = await stripe.checkout.sessions.create(
    {
      mode: "setup",
      customer: customerId,
      payment_method_types: ["card"],
      shipping_address_collection: {
        allowed_countries: ["US"]
      },
      customer_update: {
        name: "auto",
        shipping: "auto"
      },
      success_url: `${origin}/api/payment/setup/complete?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/budget?setup=canceled`,
      client_reference_id: input.budget?.id,
      metadata: {
        ...stripeTags,
        blinkbox_user_id: input.user.id,
        blinkbox_budget_id: input.budget?.id ?? ""
      },
      setup_intent_data: {
        metadata: {
          ...stripeTags,
          blinkbox_user_id: input.user.id,
          blinkbox_budget_id: input.budget?.id ?? "",
          blinkbox_consent_version: input.budget?.consentVersion ?? "",
          blinkbox_consent_accepted_at: input.budget?.acceptedAt ?? ""
        }
      }
    },
    {
      idempotencyKey: `blinkbox-setup:${input.user.id}:${input.budget?.id ?? "none"}:${input.budget?.acceptedAt ?? nowIso()}`
    }
  );

  if (session.livemode !== isProduction || !session.url || !ownsStripeMetadata(session.metadata)) throw new Error("Unexpected checkout session");
  const state = getState();
  if (!state.checkoutSetupSessions.some(candidate => candidate.id === session.id)) {
    state.checkoutSetupSessions.push({ id: session.id, userId: input.user.id, budgetId: input.budget?.id,
      stripeCustomerId: customerId, provider: "stripe_checkout", url: session.url,
      status: "created", consentAcceptedAt: input.budget?.acceptedAt, createdAt: nowIso() });
  }
  return {
    id: session.id,
    userId: input.user.id,
    budgetId: input.budget?.id,
    mode: "setup" as const,
    provider: "stripe_checkout" as const,
    url: session.url ?? `${origin}/budget?setup=failed`,
    stripeCustomerId: customerId
  };
}

export async function retrieveCompletedSetupSession(sessionId: string) {
  if (sessionId.startsWith("cs_demo")) {
    if (usesDatabase()) throw new Error("Demo sessions are not accepted on deployments");
    return completeDemoCheckoutSession(sessionId);
  }

  const stripe = await verifiedStripe();
  if (!stripe) {
    throw new Error("Stripe is not configured for this checkout session");
  }

  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["setup_intent"]
  });
  if (session.livemode !== isProduction || !ownsStripeMetadata(session.metadata)) throw new Error("Foreign Stripe session");
  const bound = getState().checkoutSetupSessions.find(candidate => candidate.id === session.id);
  if (!bound || bound.userId !== session.metadata?.blinkbox_user_id || bound.budgetId !== session.metadata?.blinkbox_budget_id) throw new Error("Unknown checkout session");
  if (session.mode !== "setup") {
    throw new Error("Checkout session is not a setup session");
  }
  if (session.status !== "complete") {
    throw new Error("Checkout setup session is not complete");
  }

  const setupIntent =
    typeof session.setup_intent === "string"
      ? await stripe.setupIntents.retrieve(session.setup_intent)
      : session.setup_intent;
  if (!setupIntent || setupIntent.status !== "succeeded" || setupIntent.livemode !== isProduction || !ownsStripeMetadata(setupIntent.metadata) || setupIntent.metadata.blinkbox_user_id !== bound.userId || setupIntent.metadata.blinkbox_budget_id !== bound.budgetId || setupIntent.metadata.blinkbox_consent_accepted_at !== bound.consentAcceptedAt) {
    throw new Error("SetupIntent did not succeed");
  }

  const paymentMethodId =
    typeof setupIntent.payment_method === "string"
      ? setupIntent.payment_method
      : setupIntent.payment_method?.id;
  if (!paymentMethodId) {
    throw new Error("SetupIntent did not return a payment method");
  }

  const customerId =
    typeof session.customer === "string" ? session.customer : session.customer?.id;
  if (!customerId || customerId !== bound.stripeCustomerId || setupIntent.customer !== customerId) {
    throw new Error("Checkout session did not return a customer");
  }

  const customer = await stripe.customers.retrieve(customerId);
  if (customer.deleted || !ownsStripeMetadata(customer.metadata) || customer.metadata.blinkbox_user_id !== bound.userId) throw new Error("Customer ownership mismatch");
  const shippingAddress =
    normalizeStripeShipping(session.shipping_details) ??
    (!customer.deleted ? normalizeStripeShipping(customer.shipping) : undefined);
  const customerEmail =
    normalizeEmail(session.customer_details?.email) ??
    (!customer.deleted ? normalizeEmail(customer.email) : undefined);

  return {
    id: session.id,
    userId: session.metadata?.blinkbox_user_id ?? setupIntent.metadata?.blinkbox_user_id,
    budgetId: session.metadata?.blinkbox_budget_id ?? setupIntent.metadata?.blinkbox_budget_id,
    provider: "stripe_checkout" as const,
    stripeCustomerId: customerId,
    stripeSetupIntentId: setupIntent.id,
    stripePaymentMethodId: paymentMethodId,
    shippingAddress,
    customerEmail
  };
}

function normalizeEmail(email: string | null | undefined) {
  const normalized = email?.trim().toLowerCase();
  return normalized || undefined;
}

function normalizeStripeShipping(
  shipping:
    | {
        name?: string | null;
        address?: {
          line1?: string | null;
          line2?: string | null;
          city?: string | null;
          state?: string | null;
          postal_code?: string | null;
          country?: string | null;
        } | null;
      }
    | null
    | undefined
): CollectedShippingAddress | undefined {
  const address = shipping?.address;
  if (
    !shipping?.name ||
    !address?.line1 ||
    !address.city ||
    !address.state ||
    !address.postal_code ||
    !address.country
  ) {
    return undefined;
  }

  return {
    recipientName: shipping.name,
    line1: address.line1,
    line2: address.line2 ?? undefined,
    city: address.city,
    state: address.state,
    zip: address.postal_code,
    country: address.country.toUpperCase()
  };
}

function createDemoCheckoutSession(input: {
  userId: string;
  budgetId?: string;
  origin: string;
}) {
  const sessionId = makeId("cs_demo");
  const setupIntentId = makeId("seti_demo");
  const paymentMethodId = makeId("pm_demo");
  const customerId = `cus_demo_${input.userId}`;
  const user = getState().users.find((candidate) => candidate.id === input.userId);
  const session: CheckoutSetupSession = {
    id: sessionId,
    userId: input.userId,
    budgetId: input.budgetId,
    stripeCustomerId: customerId,
    stripeSetupIntentId: setupIntentId,
    stripePaymentMethodId: paymentMethodId,
    provider: "demo_checkout",
    url: `${input.origin}/payment/setup?checkout_session=${sessionId}`,
    status: "created",
    customerEmail: user?.email ?? user?.pendingEmail ?? "stripe-customer@example.com",
    shippingAddress: {
      recipientName: "BlinkBox Test",
      line1: "101 Market St",
      city: "San Francisco",
      state: "CA",
      zip: "94105",
      country: "US"
    },
    createdAt: nowIso()
  };
  getState().checkoutSetupSessions.push(session);

  return {
    id: session.id,
    userId: session.userId,
    budgetId: session.budgetId,
    mode: "setup" as const,
    provider: session.provider,
    url: session.url,
    stripeCustomerId: customerId
  };
}

function completeDemoCheckoutSession(sessionId: string) {
  const session = getState().checkoutSetupSessions.find((candidate) => candidate.id === sessionId);
  if (!session) {
    throw new Error("Checkout setup session not found");
  }

  session.status = "complete";
  return {
    id: session.id,
    userId: session.userId,
    budgetId: session.budgetId,
    provider: session.provider,
    stripeCustomerId: session.stripeCustomerId,
    stripeSetupIntentId: session.stripeSetupIntentId,
    stripePaymentMethodId: session.stripePaymentMethodId,
    shippingAddress: session.shippingAddress,
    customerEmail: session.customerEmail
  };
}

export async function createPaymentIntent(input: {
  userId: string; orderId: string; decisionId: string; budgetId: string; periodKey: string;
  amountCents: number; idempotencyKey: string; customerId: string; paymentMethodId: string;
}) {
  const stripe = await verifiedStripe();
  if (!stripe) {
    if (usesDatabase()) throw new Error("Stripe configuration required");
    return { id: makeId("pi_demo"), status: "succeeded" as const, amount: input.amountCents };
  }
  const customer = await stripe.customers.retrieve(input.customerId);
  if (customer.deleted || !ownsStripeMetadata(customer.metadata) || customer.metadata.blinkbox_user_id !== input.userId) throw new Error("Stripe customer does not belong to BlinkBox");
  const paymentMethod = await stripe.paymentMethods.retrieve(input.paymentMethodId);
  if (paymentMethod.customer !== input.customerId) throw new Error("Payment method does not belong to the customer");
  return stripe.paymentIntents.create({
    amount: input.amountCents, currency: "usd", customer: input.customerId,
    payment_method: input.paymentMethodId, off_session: true, confirm: true,
    metadata: { ...stripeTags, order: input.orderId, blinkbox_user_id: input.userId,
      blinkbox_budget_id: input.budgetId, blinkbox_decision_id: input.decisionId,
      blinkbox_period_key: input.periodKey }
  }, { idempotencyKey: input.idempotencyKey });
}

export async function retrieveGiftPaymentIntent(id: string) {
  const stripe = await verifiedStripe();
  if (!stripe) throw new Error("Stripe configuration required");
  return stripe.paymentIntents.retrieve(id);
}

export async function createGiftRefund(order: import("./types").Order) {
  const stripe = await verifiedStripe();
  if (!stripe || !order.stripePaymentIntentId) throw new Error("Stripe payment required");
  const intent = await stripe.paymentIntents.retrieve(order.stripePaymentIntentId);
  if (intent.livemode !== isProduction || !ownsStripeMetadata(intent.metadata) || intent.metadata.order !== order.id || intent.amount_received !== order.amountCents || intent.status !== "succeeded") throw new Error("Refund payment ownership mismatch");
  return stripe.refunds.create({ payment_intent: intent.id, amount: order.amountCents, metadata: { ...stripeTags, order: order.id, blinkbox_user_id: order.userId, blinkbox_budget_id: order.budgetId } }, { idempotencyKey: `gift-refund:${order.id}` });
}
