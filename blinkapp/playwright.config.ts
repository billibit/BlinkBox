import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./browser-e2e",
  timeout: 30_000,
  workers: 1,
  expect: {
    timeout: 5_000
  },
  fullyParallel: false,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "on-first-retry"
  },
  webServer: {
    command: "pnpm dev --hostname 127.0.0.1 --port 3100",
    env: {
      ...process.env,
      BLINKBOX_USE_DEMO_STRIPE_CHECKOUT:
        process.env.RUN_STRIPE_CHECKOUT_E2E === "1" ? "0" : "1"
    },
    url: "http://127.0.0.1:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] }
    }
  ]
});
