import { expect, test } from "@playwright/test";
import { createHmac } from "node:crypto";
const testSecret = process.env.AUTH_SECRET;
test.skip(testSecret !== "blinkbox-local-smoke-only", "Run with the isolated demo secret, not deployed credentials");

test("admin opens and closes staging while purchase endpoints enforce the flag", async ({ page, context, request }) => {
  expect((await request.post("/api/test/reset")).ok()).toBe(true);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login/);
  const id = "admin_1";
  const signature = createHmac("sha256", testSecret!).update("bb_session:" + id).digest("base64url");
  await context.addCookies([{ name: "bb_session", value: `${id}.${signature}`, url: "http://127.0.0.1:3100" }]);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Storefront" })).toBeVisible();
  await page.getByRole("button", { name: "Close storefront" }).click();
  await expect(page.getByRole("status")).toContainText("Closed");
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Begin" })).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("closed");
  expect((await request.post("/api/payment/setup")).status()).toBe(503);
  await page.goto("/admin");
  await page.getByRole("button", { name: "Open staging storefront" }).click();
  await expect(page.getByRole("status")).toContainText("Open");
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Begin" })).toBeVisible();
  await page.goto("/admin");
  await page.getByRole("button", { name: "Close storefront" }).click();
  await expect(page.getByRole("status")).toContainText("Closed");
});
