import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getState, resetStateForTests } from "../lib/mock-store";
import { duePlans, runDueSchedules } from "../lib/schedule-service";
import { recommend } from "../lib/recommendation";

beforeEach(() => {
  resetStateForTests();
  getState().decisions = [];
});
afterEach(() => vi.unstubAllGlobals());

function gateway(index: number) {
  const request = vi.fn(async () => Response.json({
    choices: [{ message: { content: JSON.stringify({ index, reason: "Fits their style." }) } }]
  }));
  vi.stubGlobal("fetch", request);
  return request;
}

test("only sends catalog and scored preferences, with approval required", async () => {
  const [plan] = duePlans(new Date());
  const request = gateway(plan.options.length - 1);
  const pick = await recommend(plan.options, "test");
  const body = JSON.stringify(request.mock.calls);
  const user = getState().users[0];
  for (const field of [user.id, user.email!, user.aboutYourself!, pick.id]) expect(body).not.toContain(field);
  const [decision] = runDueSchedules(new Date(), new Map([[plan.key, pick]]));
  expect(decision.itemId).toBe(plan.options.at(-1)?.id);
  expect(decision.status).toBe("pending_admin_review");
  expect(getState().budgetReservations).toHaveLength(0);
  expect(getState().orders).toHaveLength(0);
});

test("invalid model output and stale choices do not authorize gifts", async () => {
  const [plan] = duePlans(new Date());
  gateway(plan.options.length);
  await expect(recommend(plan.options, "test")).rejects.toThrow();
  expect(runDueSchedules(new Date(), new Map())).toHaveLength(0);
  expect(duePlans(new Date())[0].key).toBe(plan.key);
  gateway(0);
  const pick = await recommend(plan.options, "test");
  getState().catalog.find(item => item.id === pick.id)!.stock = 0;
  expect(runDueSchedules(new Date(), new Map([[plan.key, pick]]))).toHaveLength(0);
});
