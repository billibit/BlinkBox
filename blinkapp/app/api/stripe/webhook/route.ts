import { env, isProduction } from "@/lib/env";
import { completePaymentSetupFromSession, reconcileGiftPayment, reconcileGiftRefund } from "@/lib/payment-service";
import { ownsStripeMetadata, retrieveGiftPaymentIntent } from "@/lib/stripe";
import { withDatabaseState } from "@/lib/database-state";
import { getState } from "@/lib/mock-store";
import { nowIso } from "@/lib/utils";
import { NextResponse } from "next/server";
import Stripe from "stripe";

export async function POST(request: Request) {
  if (!env.STRIPE_WEBHOOK_SECRET) return NextResponse.json({ error: "Webhook unavailable" }, { status: 503 });
  let event: Stripe.Event;
  try {
    event = Stripe.webhooks.constructEvent(await request.text(), request.headers.get("stripe-signature") ?? "", env.STRIPE_WEBHOOK_SECRET);
  } catch { return NextResponse.json({ error: "Invalid Stripe signature" }, { status: 400 }); }
  if (event.livemode !== isProduction || (event.account && event.account !== env.STRIPE_ACCOUNT_ID)) return NextResponse.json({ received: true });
  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      if (session.mode !== "setup" || !ownsStripeMetadata(session.metadata)) return NextResponse.json({ received: true });
      await withDatabaseState(async () => {
        const state = getState();
        if (state.stripeEvents.some(e => e.id === event.id)) return;
        const bound = state.checkoutSetupSessions.find(s => s.id === session.id);
        if (!bound) throw new Error("Setup binding pending");
        if (bound.status === "created") await completePaymentSetupFromSession({ userId: bound.userId, sessionId: session.id, requestUrl: request.url });
        state.stripeEvents.push({ id: event.id, type: event.type, createdAt: nowIso() });
      });
    } else if (event.type === "payment_intent.succeeded" || event.type === "payment_intent.payment_failed" || event.type === "payment_intent.canceled" || event.type === "payment_intent.processing") {
      const intent = event.data.object;
      if (!ownsStripeMetadata(intent.metadata)) return NextResponse.json({ received: true });
      await withDatabaseState(async () => {
        const state = getState();
        if (state.stripeEvents.some(e => e.id === event.id)) return;
        const order = state.orders.find(o => o.id === intent.metadata.order);
        if (!order) throw new Error("Order binding pending");
        reconcileGiftPayment(order, await retrieveGiftPaymentIntent(intent.id));
        state.stripeEvents.push({ id: event.id, type: event.type, createdAt: nowIso() });
      });
    } else if (event.type === "refund.created" || event.type === "refund.updated" || event.type === "refund.failed") {
      const refund = event.data.object;
      if (!ownsStripeMetadata(refund.metadata)) return NextResponse.json({ received: true });
      await withDatabaseState(() => {
        if (getState().stripeEvents.some(e => e.id === event.id)) return;
        reconcileGiftRefund(refund);
        getState().stripeEvents.push({ id: event.id, type: event.type, createdAt: nowIso() });
      });
    }
    return NextResponse.json({ received: true });
  } catch { return NextResponse.json({ error: "Reconciliation pending" }, { status: 503 }); }
}
