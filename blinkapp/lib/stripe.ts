import Stripe from "stripe";
import { env } from "./env";
import { getState } from "./mock-store";
import type { CheckoutSetupSession, PaymentBudget, User } from "./types";
import { makeId, nowIso } from "./utils";

let stripeClient: Stripe | null = null;

function getStripeClient() {
  if (
    !env.STRIPE_SECRET_KEY ||
    process.env.VITEST === "true" ||
    process.env.BLINKBOX_USE_DEMO_STRIPE_CHECKOUT === "1"
  ) {
    return null;
  }

  stripeClient ??= new Stripe(env.STRIPE_SECRET_KEY);
  return stripeClient;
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
  const stripe = getStripeClient();
  const origin = originFromRequestUrl(input.requestUrl);

  if (!stripe) {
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
          email: input.user.email,
          name: input.user.name,
          metadata: {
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
      success_url: `${origin}/api/payment/setup/complete?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/budget?setup=canceled`,
      metadata: {
        blinkbox_user_id: input.user.id,
        blinkbox_budget_id: input.budget?.id ?? ""
      },
      setup_intent_data: {
        metadata: {
          blinkbox_user_id: input.user.id,
          blinkbox_budget_id: input.budget?.id ?? "",
          blinkbox_consent_version: input.budget?.consentVersion ?? ""
        }
      }
    },
    {
      idempotencyKey: `blinkbox-setup:${input.user.id}:${input.budget?.id ?? "none"}:${input.budget?.acceptedAt ?? nowIso()}`
    }
  );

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
    return completeDemoCheckoutSession(sessionId);
  }

  const stripe = getStripeClient();
  if (!stripe) {
    throw new Error("Stripe is not configured for this checkout session");
  }

  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["setup_intent"]
  });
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
  if (!setupIntent || setupIntent.status !== "succeeded") {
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
  if (!customerId) {
    throw new Error("Checkout session did not return a customer");
  }

  return {
    id: session.id,
    userId: session.metadata?.blinkbox_user_id ?? setupIntent.metadata?.blinkbox_user_id,
    budgetId: session.metadata?.blinkbox_budget_id ?? setupIntent.metadata?.blinkbox_budget_id,
    provider: "stripe_checkout" as const,
    stripeCustomerId: customerId,
    stripeSetupIntentId: setupIntent.id,
    stripePaymentMethodId: paymentMethodId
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
    stripePaymentMethodId: session.stripePaymentMethodId
  };
}

export async function createPaymentIntent(input: {
  userId: string;
  amountCents: number;
  idempotencyKey: string;
}) {
  return {
    id: makeId("pi_demo"),
    status: "succeeded" as const,
    amount: input.amountCents,
    userId: input.userId,
    idempotencyKey: input.idempotencyKey
  };
}
