import { enqueueNotification } from "./notification-service";
import { findCatalogItem } from "./catalog-service";
import { hasShippingAddress } from "./address-service";
import { getState } from "./mock-store";
import { nowIso } from "./utils";

export function listOrders() {
  return getState().orders;
}

export function listOrdersForUser(userId: string) {
  return getState().orders.filter((order) => order.userId === userId);
}

export function fulfillOrder(input: {
  orderId: string;
  trackingCode?: string;
  deliveryMessage?: string;
  fulfillmentNotes: string;
}) {
  const order = getState().orders.find((candidate) => candidate.id === input.orderId);
  if (!order) throw new Error("Order not found");
  if (order.status !== "manual_fulfillment") {
    throw new Error("Only manually fulfilment-ready orders can be fulfilled");
  }
  const item = findCatalogItem(order.itemId);
  if (item?.type === "physical" && !hasShippingAddress(order.userId)) {
    throw new Error("Physical gifts require a shipping address before fulfilment");
  }

  if (item?.type === "digital" && !input.deliveryMessage?.trim()) {
    throw new Error("Enter delivery instructions for the recipient");
  }
  order.deliveryMessage = input.deliveryMessage?.trim() || undefined;
  order.status = "fulfilled";
  order.trackingCode = input.trackingCode;
  order.fulfillmentNotes = input.fulfillmentNotes;
  order.fulfilledAt = nowIso();
  const recipient = getState().users.find(user => user.id === order.userId);
  const style = recipient?.personality ?? "cozy";
  const reason = style === "curious" ? "Here’s something to explore" :
    style === "bright" ? "A little lift for your day" : "A quiet treat for you";
  enqueueNotification({ id: `fulfilled:${order.id}`, userId: order.userId, subject: "Your surprise has been fulfilled", message: `${reason} — your ${item?.category ?? "BlinkBox"} surprise is ready.${order.trackingCode ? ` Tracking reference: ${order.trackingCode}.` : ""} When you are ready, leave feedback in your gift history.` });
  return order;
}

export function getOrderView(orderId: string) {
  const order = getState().orders.find((candidate) => candidate.id === orderId);
  if (!order) return null;
  return {
    ...order,
    item: findCatalogItem(order.itemId)
  };
}
