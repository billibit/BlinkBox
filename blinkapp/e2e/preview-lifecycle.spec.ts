import { beforeEach, expect, test } from "vitest";
import { getState, resetStateForTests } from "../lib/mock-store";
import { runDueSchedules } from "../lib/schedule-service";
import { approveDecision } from "../lib/decision-service";
import { fulfillOrder } from "../lib/order-service";
import { POST as feedback } from "../app/api/feedback/route";
import { POST as support } from "../app/api/support/route";
import { POST as pause } from "../app/api/admin/schedules/route";
import { resolveSupportRequest } from "../lib/support-service";
import { getRemainingBudget } from "../lib/budget-service";

function request(data: Record<string, string>) {
  return new Request("http://localhost", { method: "POST", body: new URLSearchParams(data) });
}

beforeEach(() => {
  resetStateForTests();
  const state = getState();
  state.decisions = [];
  state.users[0].giftFormat = "digital";
  state.paymentMethods.push({ id: "pm_ref_demo", userId: state.users[0].id, stripeCustomerId: "cus_demo_beta",
    stripePaymentMethodId: "pm_demo_beta", default: true, setupComplete: true });
});

test("blocked categories win over preferences and are rechecked before approval", async () => {
  const user = getState().users[0];
  user.blockedCategories = "Tea, ENTERTAINMENT ";
  user.favoriteCategories = "entertainment";
  expect(runDueSchedules()).toHaveLength(0);
  user.blockedCategories = "";
  const [decision] = runDueSchedules(new Date("2026-07-10"));
  expect(decision.itemId).toBe("gift_indie_game");
  user.giftFormat = "physical";
  await expect(approveDecision(decision.id, "admin_1")).rejects.toThrow(/preferences/);
  expect(getState().orders).toHaveLength(0);
});

test("only admins can pause gifts and only an owner can request order support", async () => {
  expect((await pause(request({ userId: "user_beta_1", action: "pause" }))).status).toBe(403);
  expect(getState().schedules[0].paused).toBe(false);
  expect((await support(request({ type: "refund", message: "Refund", orderId: "other" }))).status).toBe(404);
  expect(getState().support).toHaveLength(0);
});

test("digital gift, feedback, support and retries keep one charge and one resolution", async () => {
  const state = getState();
  const [decision] = runDueSchedules();
  expect(runDueSchedules()).toHaveLength(0);
  expect(state.ledger).toHaveLength(0);
  const order = await approveDecision(decision.id, "admin_1");
  const data = { orderId: order.id, rating: "5", liked: "true", comment: "Nice" };
  expect((await feedback(request(data))).status).toBe(404);
  const input = { orderId: order.id, fulfillmentNotes: "Internal only" };
  expect(() => fulfillOrder(input)).toThrow(/instructions/);
  fulfillOrder({ ...input, deliveryMessage: "Your digital gift" });
  expect(() => fulfillOrder(input)).toThrow();
  expect(order.deliveryMessage).toBe("Your digital gift");
  expect(state.ledger).toHaveLength(1);
  expect(getRemainingBudget(order.userId)).toBe(2300);
  for (let i = 0; i < 2; i++) expect((await feedback(request(data))).status).toBe(303);
  expect(state.feedback).toHaveLength(1);
  expect((await support(request({ type: "replacement", message: "Help", orderId: order.id }))).status).toBe(303);
  const ticket = state.support[0];
  expect(ticket.orderId).toBe(order.id);
  resolveSupportRequest(ticket.id, "First reply");
  resolveSupportRequest(ticket.id, "Duplicate");
  expect(ticket.resolution).toBe("First reply");
});

test("enforces price and monthly limits even when a paid gift was refunded", async () => {
  const { withinGiftFrequency } = await import("../lib/schedule-service");
  const state = getState();
  const user = state.users[0];
  user.maxGiftCents = 1199;
  expect(runDueSchedules()).toHaveLength(0);
  user.maxGiftCents = 1200;
  state.schedules[0].nextRunAt = new Date().toISOString();
  const [decision] = runDueSchedules();
  user.maxMonthlyGifts = 1;
  const order = await approveDecision(decision.id, "admin_1");
  order.status = "refunded";
  expect(withinGiftFrequency(user, new Date("2026-07-01T06:59:59Z"))).toBe(false);
  expect(withinGiftFrequency(user, new Date("2026-07-01T07:00:00Z"))).toBe(true);
  user.minGiftDays = 30;
  expect(withinGiftFrequency(user, new Date("2026-07-01T07:00:00Z"))).toBe(false);
  expect(withinGiftFrequency(user, new Date("2026-07-07T12:00:00Z"))).toBe(true);
});

test("an admin pause between reservation and charge blocks the intent until resumed", async () => {
  const { prepareDecisionApproval, chargeApprovedOrder } = await import("../lib/decision-service");
  const state = getState();
  const [decision] = runDueSchedules();
  const order = prepareDecisionApproval(decision.id, "admin_1");
  state.schedules[0].paused = true;
  await expect(chargeApprovedOrder(order.id)).rejects.toThrow(/paused/);
  expect(order.stripePaymentIntentId).toBeUndefined();
  expect(state.ledger).toHaveLength(0);
  state.schedules[0].paused = false;
  await chargeApprovedOrder(order.id);
  expect(state.ledger).toHaveLength(1);
});
