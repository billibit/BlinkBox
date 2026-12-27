import { expect, test } from "@playwright/test";
import type { APIRequestContext, Page } from "@playwright/test";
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

async function resetApp(request: APIRequestContext) {
  const response = await request.post("/api/test/reset");
  expect(response.ok()).toBeTruthy();
}

async function completePaymentSetup(page: Page) {
  await expect(page).toHaveURL(/\/payment\/setup/);
  await expect(page.getByRole("heading", { name: "Stripe Checkout setup" })).toBeVisible();
  await expect(page.getByText("Stripe Checkout").first()).toBeVisible();
  await expect(page.getByLabel("Card number")).toHaveCount(0);

  await page.getByRole("link", { name: "Continue to Stripe Checkout" }).click();

  await expect(page).toHaveURL(/\/budget\/complete$/);
  await expect(page.getByRole("heading", { name: "Your budget is ready." })).toBeVisible();
}

test.describe("BlinkBox use cases", () => {
  test.beforeEach(async ({ request }) => {
    await resetApp(request);
  });

  test("public entry points route users into onboarding and account entry pages", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "A little surprise, chosen for you.", exact: true })
    ).toBeVisible();
    await page.getByRole("link", { name: "Begin" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    await expect(page.getByRole("heading", { name: "Onboarding", exact: true })).toBeVisible();

    await page.goto("/signup");
    await page.getByRole("link", { name: "Start onboarding" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);

    await page.goto("/login");
    await page.getByRole("link", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("customer onboarding saves profile name and moves into budget setup", async ({ page }) => {
    await page.goto("/onboarding");
    await page.getByLabel("Name").fill("Alex Journey");
    await page
      .getByLabel("Tell me about yourself")
      .fill("I like calming gifts, useful desk objects, tea, and low-clutter surprises.");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page).toHaveURL(/\/budget$/);
    await expect(page.getByRole("heading", { name: "Budget payment" })).toBeVisible();

    await page.goto("/admin/users");
    await expect(page.getByText("Alex Journey")).toBeVisible();
  });

  test("customer saves budget terms, completes Stripe setup, and DB stores the budget authorization", async ({
    page
  }) => {
    test.skip(!dbUrl, "Database URL is required for local-env budget persistence coverage.");

    await page.goto("/budget");
    await page.getByLabel("Budget amount").fill("72");
    await page.getByLabel("Period").selectOption("monthly");
    await page.getByRole("checkbox", { name: /I authorize BlinkBox/ }).check();
    await page.getByRole("button", { name: "Save budget" }).click();

    await completePaymentSetup(page);
    await expect(page.getByText("$72.00")).toBeVisible();
    await expect(page.getByText("Monthly")).toBeVisible();

    const sql = postgres(dbUrl, { max: 1 });
    try {
      const [budget] = await sql`
        select
          b.user_id,
          b.payment_method_id,
          b.budget_amount_cents,
          b.period_type,
          b.period_interval_count,
          b.status,
          pm.setup_complete,
          p.period_key,
          p.used_amount_cents,
          p.reserved_amount_cents
        from payment_budgets b
        left join payment_methods pm on pm.id = b.payment_method_id
        join budget_periods p on p.budget_id = b.id
        where b.id = 'budget_1'
          and p.period_key like '%:monthly'
        order by p.created_at desc
        limit 1
      `;

      expect(budget).toBeTruthy();
      expect(budget.user_id).toBe("user_beta_1");
      expect(budget.payment_method_id).toBe("pm_ref_1");
      expect(Number(budget.budget_amount_cents)).toBe(7200);
      expect(budget.period_type).toBe("monthly");
      expect(Number(budget.period_interval_count)).toBe(1);
      expect(budget.status).toBe("active");
      expect(budget.setup_complete).toBe(true);
      expect(Number(budget.used_amount_cents)).toBe(0);
      expect(Number(budget.reserved_amount_cents)).toBe(0);
    } finally {
      await sql.end();
    }
  });

  test("customer can start Stripe setup from the payment setup panel without changing budget terms", async ({
    page
  }) => {
    await page.goto("/budget");
    await page.getByRole("button", { name: "Start Stripe setup" }).click();

    await expect(page).toHaveURL(/\/payment\/setup/);
    await expect(page.getByText("$35.00")).toBeVisible();
    await completePaymentSetup(page);
    await expect(page.getByText("$35.00")).toBeVisible();
  });

  test("real Stripe Checkout setup flow can save a test card", async ({ page }) => {
    test.skip(
      process.env.RUN_STRIPE_CHECKOUT_E2E !== "1",
      "Set RUN_STRIPE_CHECKOUT_E2E=1 and Stripe test keys to run the hosted Checkout flow."
    );

    await page.goto("/budget");
    await page.getByLabel("Budget amount").fill("74");
    await page.getByRole("checkbox", { name: /I authorize BlinkBox/ }).check();
    await page.getByRole("button", { name: "Save budget and continue to Stripe" }).click();

    await expect(page).toHaveURL(/checkout\.stripe\.com/);
    await page.getByLabel("Card number").fill("4242424242424242");
    await page.getByLabel("Expiration").fill("1234");
    await page.getByLabel("CVC").fill("123");
    await page.getByLabel("Name on card").fill("Alex Chen");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page).toHaveURL(/\/budget\/complete$/);
    await expect(page.getByRole("heading", { name: "Your budget is ready." })).toBeVisible();
  });

  test("customer gift area hides details until an admin-approved order is fulfilled", async ({
    page
  }) => {
    await page.goto("/gifts");
    await expect(page.getByText("Nothing to reveal yet.")).toBeVisible();

    await page.goto("/admin/decisions");
    await page.getByRole("button", { name: "Approve, reserve budget, and charge" }).click();
    await expect(page).toHaveURL(/\/admin\/orders$/);
    await expect(page.getByText("Payment confirmed")).toBeVisible();

    await page.goto("/gifts");
    await expect(page.getByText("A BlinkBox surprise")).toBeVisible();
    await expect(page.getByRole("link", { name: "Leave feedback" })).toHaveCount(0);

    await page.goto("/admin/orders");
    await page.getByLabel("Tracking code").fill("TRACK-JOURNEY-001");
    await page.getByLabel("Fulfilment notes").fill("Packed, purchased, and ready for reveal.");
    await page.getByRole("button", { name: "Mark fulfilled" }).click();

    await expect(page.getByText("fulfilled")).toBeVisible();
    await page.goto("/gifts");
    await expect(page.getByRole("link", { name: "Leave feedback" })).toBeVisible();
  });

  test("admin can reject an AI gift decision without creating an order or payment", async ({
    page
  }) => {
    await page.goto("/admin/decisions");
    await expect(page.getByText("pending admin review")).toBeVisible();
    await page.getByRole("button", { name: "Reject" }).click();

    await expect(page).toHaveURL(/\/admin\/decisions$/);
    await expect(page.getByText("rejected")).toBeVisible();
    await expect(page.getByText("pending admin review")).toHaveCount(0);

    await page.goto("/admin/orders");
    await expect(page.getByText("No orders yet. Approve a decision first.")).toBeVisible();

    await page.goto("/gifts");
    await expect(page.getByText("Nothing to reveal yet.")).toBeVisible();
  });

  test("admin approval is blocked when the gift exceeds the active budget", async ({ page }) => {
    await page.goto("/budget");
    await page.getByLabel("Budget amount").fill("5");
    await page.getByRole("checkbox", { name: /I authorize BlinkBox/ }).check();
    await page.getByRole("button", { name: "Save budget" }).click();
    await completePaymentSetup(page);

    await page.goto("/admin/decisions");
    await page.getByRole("button", { name: "Approve, reserve budget, and charge" }).click();

    await expect(page).toHaveURL(/\/admin\/decisions\?error=/);
    await expect(page.getByRole("heading", { name: "Approval blocked" })).toBeVisible();
    await expect(page.getByText("Gift exceeds remaining budget")).toBeVisible();
    await expect(page.getByText("pending admin review")).toBeVisible();

    await page.goto("/admin/orders");
    await expect(page.getByText("No orders yet. Approve a decision first.")).toBeVisible();
  });

  test("admin approval is blocked when the budget is paused", async ({ page }) => {
    await page.goto("/budget");
    await page.getByLabel("Status").selectOption("paused");
    await page.getByRole("button", { name: "Update status" }).click();
    await expect(page).toHaveURL(/\/budget\?setup=status_updated$/);
    await page.goto("/budget");
    await page.getByRole("checkbox", { name: /I authorize BlinkBox/ }).check();
    await page.getByRole("button", { name: "Save budget" }).click();
    await completePaymentSetup(page);

    await page.goto("/admin/decisions");
    await page.getByRole("button", { name: "Approve, reserve budget, and charge" }).click();

    await expect(page).toHaveURL(/\/admin\/decisions\?error=/);
    await expect(page.getByRole("heading", { name: "Approval blocked" })).toBeVisible();
    await expect(page.getByText("User does not have an active payment budget")).toBeVisible();
    await expect(page.getByText("pending admin review")).toBeVisible();

    await page.goto("/admin/orders");
    await expect(page.getByText("No orders yet. Approve a decision first.")).toBeVisible();
  });

  test("admin can run due schedules to create a new pending decision after rejection", async ({
    page
  }) => {
    await page.goto("/admin/decisions");
    await page.getByRole("button", { name: "Reject" }).click();
    await expect(page.getByText("rejected")).toBeVisible();

    await page.getByRole("button", { name: "Run due schedules" }).click();
    await expect(page).toHaveURL(/\/admin\/decisions$/);
    await expect(page.getByText("pending admin review")).toBeVisible();
    await expect(page.getByText("Configured budget period surprise window is due")).toBeVisible();
  });

  test("admin approval creates PaymentIntent evidence and manual fulfilment can be completed", async ({
    page
  }) => {
    await page.goto("/admin");
    await expect(page.getByText("Pending decisions")).toBeVisible();
    await expect(page.getByText("Manual fulfilment")).toBeVisible();

    await page.goto("/admin/decisions");
    await page.getByRole("button", { name: "Approve, reserve budget, and charge" }).click();

    await expect(page).toHaveURL(/\/admin\/orders$/);
    await expect(page.getByText("Rainy Day Tea Kit")).toBeVisible();
    await expect(page.getByText("manual fulfillment")).toBeVisible();
    await expect(page.getByText("Payment confirmed")).toBeVisible();

    await page.getByLabel("Tracking code").fill("TRACK-JOURNEY-002");
    await page.getByLabel("Fulfilment notes").fill("Manual fulfilment completed from E2E.");
    await page.getByRole("button", { name: "Mark fulfilled" }).click();

    await expect(page.getByText("fulfilled")).toBeVisible();
    await expect(page.getByText("TRACK-JOURNEY-002")).toBeVisible();
    await expect(page.getByText("Manual fulfilment completed from E2E.")).toBeVisible();
  });

  test("customer can leave feedback for a fulfilled gift", async ({ page }) => {
    await page.goto("/admin/decisions");
    await page.getByRole("button", { name: "Approve, reserve budget, and charge" }).click();
    await page.getByLabel("Fulfilment notes").fill("Digital key sent.");
    await page.getByRole("button", { name: "Mark fulfilled" }).click();

    await page.goto("/gifts");
    await page.getByRole("link", { name: "Leave feedback" }).click();
    await expect(page).toHaveURL(/\/feedback\//);
    await expect(page.getByRole("heading", { name: "Gift feedback" })).toBeVisible();
    await page.getByLabel("Rating").selectOption("4");
    await page.getByLabel("Did you like it?").selectOption("true");
    await page.getByLabel("Comment").fill("Good fit; keep the calm theme.");
    await page.getByRole("button", { name: "Save feedback" }).click();

    await expect(page).toHaveURL(/\/gifts$/);
    await expect(page.getByText("A BlinkBox surprise")).toBeVisible();
  });

  test("customer support request is visible to admins and can be resolved", async ({ page }) => {
    await page.goto("/support");
    await page.getByLabel("Type").selectOption("refund");
    await page.getByLabel("Message").fill("Please check whether this gift should be refunded.");
    await page.getByRole("button", { name: "Submit" }).click();

    await expect(page).toHaveURL(/\/support$/);
    await expect(page.getByText("Please check whether this gift should be refunded.")).toBeVisible();

    await page.goto("/admin/support");
    await expect(page.getByRole("heading", { name: "refund", exact: true })).toBeVisible();
    await expect(page.getByText("open")).toBeVisible();

    await page.getByLabel("Resolution").fill("Reviewed and resolved from admin workflow.");
    await page.getByRole("button", { name: "Resolve" }).click();

    await expect(page.getByText("resolved")).toBeVisible();
    await expect(page.getByText("Reviewed and resolved from admin workflow.")).toBeVisible();
  });

  test("admin data pages expose the expected users, catalog, decisions, orders, and support state", async ({
    page
  }) => {
    await page.goto("/admin/users");
    await expect(page.getByText("Alex Chen")).toBeVisible();
    await expect(page.getByText("operator@blinkbox.test")).toBeVisible();
    await expect(page.getByText("$35.00").first()).toBeVisible();

    await page.goto("/admin/catalog");
    await expect(page.getByText("Rainy Day Tea Kit")).toBeVisible();
    await expect(page.getByText("physical")).toBeVisible();
    await expect(page.getByText("Indie Game Night Code")).toBeVisible();
    await expect(page.getByText("digital")).toBeVisible();
    await expect(page.getByText("$18.00")).toBeVisible();
    await expect(page.getByText("Manual purchase from curated local supplier.")).toBeVisible();

    await page.goto("/admin");
    await expect(page.getByRole("link", { name: "Decisions" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Orders" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Catalog" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Users" })).toBeVisible();
  });
});
