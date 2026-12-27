import { isProduction } from "@/lib/env";
import type { Order, GiftItem } from "@/lib/types";
import { currency } from "@/lib/utils";
import { StatusBadge } from "../ui/StatusBadge";
import { MessageCircleHeart, PackageCheck, Truck } from "lucide-react";

export function OrderCard({ order, item, admin = false }: { order: Order; item: GiftItem | null; admin?: boolean }) {

  return (
    <section className="card mint">
      <div className="actions" style={{ justifyContent: "space-between", marginTop: 0 }}>
        <h3>
          <PackageCheck size={18} strokeWidth={3} />{" "}
          {admin || order.fulfilledAt ? item?.name ?? "Gift order" : "A BlinkBox surprise"}
        </h3>
        <StatusBadge status={order.status} />
      </div>
      {admin || order.stripePaymentIntentId ? (
        <p>
          <strong>{currency(order.amountCents)}</strong>
          {order.status === "payment_pending" ? " · Payment pending" : order.status === "refunded" ? " · Refunded" : order.status === "failed" ? " · Payment failed" : order.stripePaymentIntentId ? " · Stripe payment recorded" : ""}
        </p>
      ) : (
        <p className="muted">Details stay tucked away until the reveal.</p>
      )}
      {order.trackingCode && item?.type === "physical" ? (
        <p>
          <Truck size={16} strokeWidth={3} /> Tracking: {order.trackingCode}
        </p>
      ) : null}
      {order.status === "fulfilled" && order.deliveryMessage && (
        <p style={{ whiteSpace: "pre-wrap" }}>{order.deliveryMessage}</p>
      )}
      {admin && order.fulfillmentNotes ? <p className="muted">{order.fulfillmentNotes}</p> : null}
      {admin && order.status === "manual_fulfillment" ? (
        <form className="stack" action={`/api/orders/${order.id}/fulfill`} method="post">
          <label>
            Tracking code
            <input name="trackingCode" placeholder="Optional for digital gifts" />
          </label>
          <label>
            Recipient message
            <textarea name="deliveryMessage" maxLength={2000} required={item?.type === "digital"} placeholder="Shown to the recipient. Include digital delivery instructions here." />
          </label>
          <label>
            Fulfilment notes
            <textarea name="fulfillmentNotes" required placeholder="Private receipt or supplier notes" />
          </label>
          <button type="submit">
            <PackageCheck size={18} strokeWidth={3} />
            Mark fulfilled
          </button>
        </form>
      ) : null}
      {admin && order.status === "payment_pending" && <form action={`/api/decisions/${order.decisionId}/approve`} method="post"><button type="submit">Reconcile / retry payment</button></form>}
      {admin && ["manual_fulfillment", "paid", "fulfilled"].includes(order.status) && <form action={`/api/orders/${order.id}/refund`} method="post"><button className="danger" type="submit">{isProduction ? "Refund full payment" : "Refund full test payment"}</button></form>}
      {!admin && order.status === "fulfilled" ? (
        <div className="actions">
          <a className="button secondary" href={`/feedback/${order.id}`}>
            <MessageCircleHeart size={18} strokeWidth={3} />
            Leave feedback
          </a>
        </div>
      ) : null}
    </section>
  );
}
