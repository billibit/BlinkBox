import { getBudgetPeriod, getLatestBudget, persistBudgetToDatabase } from "@/lib/budget-service";
import { env } from "@/lib/env";
import { completePaymentSetupFromSession, upsertSavedPaymentMethod } from "@/lib/payment-service";
import { getState } from "@/lib/mock-store";
import { NextResponse } from "next/server";
import Stripe from "stripe";

export async function POST(request: Request) {
  const body = await request.text();
  let event: Stripe.Event;

  if (env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET) {
    const signature = request.headers.get("stripe-signature");
    if (!signature) {
      return NextResponse.json({ error: "Missing Stripe signature" }, { status: 400 });
    }

    try {
      const stripe = new Stripe(env.STRIPE_SECRET_KEY);
      event = stripe.webhooks.constructEvent(body, signature, env.STRIPE_WEBHOOK_SECRET);
    } catch {
      return NextResponse.json({ error: "Invalid Stripe signature" }, { status: 400 });
    }
  } else {
    event = JSON.parse(body) as Stripe.Event;
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId = session.metadata?.blinkbox_user_id;
    if (session.mode === "setup" && userId) {
      await completePaymentSetupFromSession({ userId, sessionId: session.id });
      await persistUserBudget(userId);
    }
  }

  if (event.type === "setup_intent.succeeded") {
    const setupIntent = event.data.object as Stripe.SetupIntent;
    const userId = setupIntent.metadata?.blinkbox_user_id;
    const customerId =
      typeof setupIntent.customer === "string" ? setupIntent.customer : setupIntent.customer?.id;
    const paymentMethodId =
      typeof setupIntent.payment_method === "string"
        ? setupIntent.payment_method
        : setupIntent.payment_method?.id;

    if (userId && customerId && paymentMethodId) {
      upsertSavedPaymentMethod({
        userId,
        stripeCustomerId: customerId,
        stripePaymentMethodId: paymentMethodId,
        stripeSetupIntentId: setupIntent.id
      });
      await persistUserBudget(userId);
    }
  }

  return NextResponse.json({ received: true });
}

async function persistUserBudget(userId: string) {
  if (process.env.VITEST === "true") return;

  const budget = getLatestBudget(userId);
  const user = getState().users.find((candidate) => candidate.id === userId);
  if (!budget || !user) return;

  const period = getBudgetPeriod(budget);
  await persistBudgetToDatabase({ user, budget, period });
}
