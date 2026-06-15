import { expect, test } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import postgres from "postgres";

function readLocalEnv() {
  const envPath = resolve(process.cwd(), ".env.local");
  const entries: Record<string, string> = {};

  if (!existsSync(envPath)) return entries;

  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) continue;
    const [, key, rawValue] = match;
    entries[key] = rawValue.replace(/^"|"$/g, "");
  }

  return entries;
}

const localEnv = readLocalEnv();
const dbUrl =
  process.env.POSTGRES_URL ??
  process.env.BLINKBOX_POSTGRES_URL ??
  localEnv.POSTGRES_URL ??
  localEnv.BLINKBOX_POSTGRES_URL;

test.describe("BlinkBox user scenarios", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.post("/api/test/reset");
    expect(response.ok()).toBeTruthy();
  });

  test("customer completes onboarding and saves a weekly budget to Postgres", async ({ page }) => {
    test.skip(!dbUrl, "Database URL is required for budget persistence coverage.");

    await page.goto("/");
    await page.getByRole("link", { name: "Begin" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);

    await page.getByLabel("Name").fill("Alex E2E");
    await page
      .getByLabel("Tell me about yourself")
      .fill("I like cozy tea, calm surprises, and useful desk items.");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page).toHaveURL(/\/budget$/);
    await page.getByLabel("Budget amount").fill("64");
    await page.getByLabel("Period").selectOption("weekly");
    await page.getByLabel("Interval count").fill("2");
    await page.getByLabel("Budget status").selectOption("active");
    await page.getByRole("button", { name: "Save budget" }).click();

    await expect(page).toHaveURL(/\/payment\/setup/);
    await expect(page.getByRole("heading", { name: "Stripe setup" })).toBeVisible();
    await expect(page.getByText("SetupIntent").first()).toBeVisible();
    await page.getByLabel("Card number").fill("4242424242424242");
    await page.getByLabel("Expiry").fill("1234");
    await page.getByLabel("CVC").fill("123");
    await page.getByLabel("Name on card").fill("Alex E2E");
    await page.getByLabel(/I authorize BlinkBox/).check();
    await page.getByRole("button", { name: "Complete setup" }).click();

    await expect(page).toHaveURL(/\/budget\?setup=complete$/);
    await expect(page.getByText("Payment setup complete")).toBeVisible();
    await expect(page.getByLabel("Budget amount")).toHaveValue("64");
    await expect(page.getByLabel("Period")).toHaveValue("weekly");
    await expect(page.getByLabel("Interval count")).toHaveValue("2");
    await expect(page.getByLabel("Budget status")).toHaveValue("active");

    await page.goto("/admin/users");
    await expect(page.getByText("Alex E2E")).toBeVisible();
    await expect(page.getByText("$64.00").first()).toBeVisible();

    const sql = postgres(dbUrl, { max: 1 });
    try {
      const [budget] = await sql`
        select
          b.id,
          b.user_id,
          b.payment_method_id,
          b.budget_amount_cents,
          b.period_type,
          b.period_interval_count,
          b.status,
          p.period_key,
          p.used_amount_cents,
          p.reserved_amount_cents
        from payment_budgets b
        join budget_periods p on p.budget_id = b.id
        where b.id = 'budget_1'
          and p.period_key like '%:weekly'
        order by p.created_at desc
        limit 1
      `;

      expect(budget).toBeTruthy();
      expect(budget.user_id).toBe("user_beta_1");
      expect(budget.payment_method_id).toBe("pm_ref_1");
      expect(Number(budget.budget_amount_cents)).toBe(6400);
      expect(budget.period_type).toBe("weekly");
      expect(Number(budget.period_interval_count)).toBe(2);
      expect(budget.status).toBe("active");
      expect(Number(budget.used_amount_cents)).toBe(0);
      expect(Number(budget.reserved_amount_cents)).toBe(0);
    } finally {
      await sql.end();
    }
  });

  test("admin approval creates a paid order that can be fulfilled and reviewed", async ({ page }) => {
    await page.goto("/gifts");
    await expect(page.getByText("Nothing to reveal yet.")).toBeVisible();

    await page.goto("/admin/orders");
    await expect(page.getByText("No orders yet. Approve a decision first.")).toBeVisible();

    await page.goto("/admin/decisions");
    await expect(page.getByText("pending admin review")).toBeVisible();
    await page.getByRole("button", { name: "Approve, reserve budget, and charge" }).click();

    await expect(page).toHaveURL(/\/admin\/orders$/);
    await expect(page.getByText("Rainy Day Tea Kit")).toBeVisible();
    await expect(page.getByText("manual fulfillment")).toBeVisible();
    await expect(page.getByText("Payment confirmed")).toBeVisible();

    await page.getByLabel("Tracking code").fill("TRACK-E2E-456");
    await page.getByLabel("Fulfilment notes").fill("Packed by E2E with receipt attached.");
    await page.getByRole("button", { name: "Mark fulfilled" }).click();

    await expect(page).toHaveURL(/\/admin\/orders$/);
    await expect(page.getByText("fulfilled")).toBeVisible();
    await expect(page.getByText("TRACK-E2E-456")).toBeVisible();
    await expect(page.getByText("Packed by E2E with receipt attached.")).toBeVisible();

    await page.goto("/gifts");
    await expect(page.getByText("A BlinkBox surprise")).toBeVisible();
    await page.getByRole("link", { name: "Leave feedback" }).click();

    await expect(page).toHaveURL(/\/feedback\//);
    await expect(page.getByRole("heading", { name: "Gift feedback" })).toBeVisible();
    await expect(page.getByText("Rainy Day Tea Kit")).toBeVisible();
    await page.getByLabel("Rating").selectOption("5");
    await page.getByLabel("Did you like it?").selectOption("true");
    await page.getByLabel("Comment").fill("Exactly the kind of cozy surprise I wanted.");
    await page.getByRole("button", { name: "Save feedback" }).click();

    await expect(page).toHaveURL(/\/gifts$/);
    await expect(page.getByText("A BlinkBox surprise")).toBeVisible();
  });

  test("customer support request is visible to admin and can be resolved", async ({ page }) => {
    await page.goto("/support");
    await page.getByLabel("Type").selectOption("replacement");
    await page
      .getByLabel("Message")
      .fill("The tea infuser arrived bent; please help with a replacement.");
    await page.getByRole("button", { name: "Submit" }).click();

    await expect(page).toHaveURL(/\/support$/);
    await expect(
      page.getByText("The tea infuser arrived bent; please help with a replacement.")
    ).toBeVisible();

    await page.goto("/admin/support");
    await expect(page.getByRole("heading", { name: "Support", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "replacement", exact: true })).toBeVisible();
    await expect(page.getByText("open")).toBeVisible();

    await page.getByLabel("Resolution").fill("Replacement approved and queued for manual send.");
    await page.getByRole("button", { name: "Resolve" }).click();

    await expect(page).toHaveURL(/\/admin\/support$/);
    await expect(page.getByText("resolved")).toBeVisible();
    await expect(page.getByText("Replacement approved and queued for manual send.")).toBeVisible();
  });
});
