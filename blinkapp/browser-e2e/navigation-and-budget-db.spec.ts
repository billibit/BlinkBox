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

const pages = [
  { path: "/", heading: "A little surprise, chosen for you.", text: "Begin" },
  { path: "/onboarding", heading: "Onboarding", text: "Tell me about yourself" },
  { path: "/budget", heading: "Budget payment", text: "Remaining active-period budget" },
  { path: "/payment/setup", heading: "Stripe setup", text: "Payment method" },
  { path: "/gifts", heading: "Gifts", text: "Nothing to reveal yet." },
  { path: "/support", heading: "Support", text: "Open request" },
  { path: "/login", heading: "Login", text: "Continue" },
  { path: "/signup", heading: "Signup", text: "Start onboarding" },
  { path: "/admin", heading: "Admin", text: "Pending decisions" },
  { path: "/admin/users", heading: "Users", text: "Alex Chen" },
  { path: "/admin/catalog", heading: "Catalog", text: "Rainy Day Tea Kit" },
  { path: "/admin/decisions", heading: "Decision review", text: "pending admin review" },
  { path: "/admin/orders", heading: "Orders", text: "No orders yet." },
  { path: "/admin/support", heading: "Support", text: "No support requests yet." }
];

test.describe("navigation, page consistency, and budget persistence", () => {
  test.beforeEach(async ({ request }) => {
    const response = await request.post("/api/test/reset");
    expect(response.ok()).toBeTruthy();
  });

  for (const pageInfo of pages) {
    test(`loads ${pageInfo.path} with consistent shell and data`, async ({ page }) => {
      const response = await page.goto(pageInfo.path);
      expect(response?.ok()).toBeTruthy();

      await expect(
        page.getByRole("heading", { name: pageInfo.heading, exact: true })
      ).toBeVisible();
      await expect(page.getByText(pageInfo.text).first()).toBeVisible();
      await expect(page.getByRole("link", { name: "BlinkBox" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Support" })).toBeVisible();
    });
  }

  test("shared navigation links route to the expected pages", async ({ page }) => {
    await page.goto("/budget");
    await page.getByRole("link", { name: "BlinkBox" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole("heading", { name: "A little surprise, chosen for you.", exact: true })
    ).toBeVisible();

    await page.getByRole("link", { name: "Support" }).click();
    await expect(page).toHaveURL(/\/support$/);
    await expect(page.getByRole("heading", { name: "Support", exact: true })).toBeVisible();
  });

  test("admin navigation links preserve operational data consistency", async ({ page }) => {
    await page.goto("/admin");

    await page.getByRole("link", { name: "Decisions" }).click();
    await expect(page).toHaveURL(/\/admin\/decisions$/);
    await expect(page.getByText("Rainy Day Tea Kit")).toBeVisible();

    await page.goto("/admin");
    await page.getByRole("link", { name: "Users" }).click();
    await expect(page).toHaveURL(/\/admin\/users$/);
    await expect(page.getByText("Alex Chen")).toBeVisible();
    await expect(page.getByText("$35.00").first()).toBeVisible();

    await page.goto("/admin");
    await page.getByRole("link", { name: "Catalog" }).click();
    await expect(page).toHaveURL(/\/admin\/catalog$/);
    await expect(page.getByText("Rainy Day Tea Kit")).toBeVisible();
    await expect(page.getByText("$18.00")).toBeVisible();
  });

  test("budget page saves budget terms to Postgres", async ({ page }) => {
    test.skip(!dbUrl, "Database URL is required for budget persistence coverage.");

    await page.goto("/budget");
    await page.getByLabel("Budget amount").fill("47");
    await page.getByLabel("Period").selectOption("custom");
    await page.getByLabel("Interval count").fill("3");
    await page.getByLabel("Budget status").selectOption("paused");
    await page.getByRole("button", { name: "Save budget" }).click();

    await expect(page).toHaveURL(/\/payment\/setup/);
    await expect(page.getByRole("heading", { name: "Stripe setup" })).toBeVisible();
    await page.getByLabel("Card number").fill("4242424242424242");
    await page.getByLabel("Expiry").fill("1234");
    await page.getByLabel("CVC").fill("123");
    await page.getByLabel("Name on card").fill("Alex Chen");
    await page.getByLabel(/I authorize BlinkBox/).check();
    await page.getByRole("button", { name: "Complete setup" }).click();

    await expect(page).toHaveURL(/\/budget\?setup=complete$/);
    await expect(page.getByText("Payment setup complete")).toBeVisible();
    await expect(page.getByLabel("Budget amount")).toHaveValue("47");
    await expect(page.getByLabel("Period")).toHaveValue("custom");
    await expect(page.getByLabel("Interval count")).toHaveValue("3");
    await expect(page.getByLabel("Budget status")).toHaveValue("paused");

    const sql = postgres(dbUrl, { max: 1 });
    try {
      const [budget] = await sql`
        select
          b.id,
          b.user_id,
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
          and p.period_key like '%:custom'
        order by p.created_at desc
        limit 1
      `;

      expect(budget).toBeTruthy();
      expect(budget.id).toBe("budget_1");
      expect(budget.user_id).toBe("user_beta_1");
      expect(Number(budget.budget_amount_cents)).toBe(4700);
      expect(budget.period_type).toBe("custom");
      expect(Number(budget.period_interval_count)).toBe(3);
      expect(budget.status).toBe("paused");
      expect(Number(budget.used_amount_cents)).toBe(0);
      expect(Number(budget.reserved_amount_cents)).toBe(0);
    } finally {
      await sql.end();
    }
  });
});
