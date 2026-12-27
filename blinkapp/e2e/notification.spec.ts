import { expect, test, vi } from "vitest";
import { getState, resetStateForTests } from "../lib/mock-store";
import { enqueueNotification, flushNotifications } from "../lib/notification-service";

vi.mock("../lib/database-state", () => ({ withDatabaseState: (fn: () => unknown) => fn() }));
vi.mock("../lib/state-context", () => ({ usesDatabase: () => true }));
vi.mock("../lib/mock-store", () => {
  const state = { users: [{ id: "a", email: "a@example.com", status: "verified" }], notifications: [] };
  return { getState: () => state, resetStateForTests: () => { state.notifications = []; } };
});
vi.mock("../lib/env", () => ({ env: { RESEND_API_KEY: "test", RESEND_FROM_EMAIL: "test@example.com" } }));

test("retry uses the same provider key, skips unverified recipients and sent events", async () => {
  resetStateForTests();
  const send = vi.fn().mockResolvedValueOnce(Response.json({ error: "retry" }, { status: 429 }))
    .mockResolvedValueOnce(Response.json({ id: "accepted" }));
  vi.stubGlobal("fetch", send);
  try {
    const event = { id: "order:123", userId: "a", message: "test", subject: "test" };
    enqueueNotification(event);
    enqueueNotification(event);
    getState().users[0].status = "email_pending";
    expect(await flushNotifications()).toBe(0);
    expect(send).not.toHaveBeenCalled();
    getState().users[0].status = "verified";
    expect(await flushNotifications([event.id])).toBe(0);
    expect(await flushNotifications()).toBe(1);
    expect(await flushNotifications()).toBe(0);
    expect(send).toHaveBeenCalledTimes(2);
    for (const [, options] of send.mock.calls) expect(options.headers.get("Idempotency-Key")).toBe("blinkbox-preview/order:123");
  } finally { vi.unstubAllGlobals(); }
});
