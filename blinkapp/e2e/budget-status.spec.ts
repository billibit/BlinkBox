import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "../app/api/budget/status/route";
import { getLatestBudget } from "../lib/budget-service";
import { resetStateForTests } from "../lib/mock-store";

function statusRequest(status: "active" | "paused") {
  const formData = new FormData();
  formData.set("status", status);

  return new Request("http://localhost/api/budget/status", {
    method: "POST",
    body: formData
  });
}

describe("budget status route", () => {
  beforeEach(() => resetStateForTests());

  it("updates the latest budget status without starting Stripe setup", async () => {
    const response = await POST(statusRequest("paused"));
    const budget = getLatestBudget("user_beta_1");

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://localhost/budget?setup=status_updated");
    expect(budget?.status).toBe("paused");
  });
});
