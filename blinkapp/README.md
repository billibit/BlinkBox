# BlinkBox Product App

`blinkapp/` will contain the Next.js customer/admin product application.

This workspace owns:

- Customer onboarding, budget payment setup, preferences, gift history, feedback, and support.
- Admin catalog, decision review, order, fulfilment, refund, and support workflows.
- Route Handlers, Server Actions, domain services, validation, Drizzle schema, migrations, app scripts, and tests.
- Stripe SetupIntent/Checkout setup mode onboarding and PaymentIntent per-gift charging after admin approval.

The app remains the authority for approvals, payments, orders, fulfilment state, support, and audit history.

## Staging only (not production)

Staging uses the original relational tables in the isolated `blinkbox_staging` PostgreSQL schema. No migration or seed writes to `public`. Preview and staging use Stripe test keys only; hosted requests never fall back to demo payments or seeded identities. The storefront is closed by default; a verified admin may open it for testing and close it again from `/admin`.

From `blinkapp/`, provision the schema and the authorized first admin using the existing local connection configuration:

```sh
node --env-file=.env.local scripts/migrate.mjs
node --env-file=.env.local scripts/staging-admin.mjs YOUR_AUTHORIZED_ADMIN_EMAIL
```

Use the pre-existing Preview environment settings for `AUTH_SECRET`, `POSTGRES_URL` (or its existing BlinkBox alias), `STRIPE_SECRET_KEY` (test), `STRIPE_ACCOUNT_ID` (the expected CloudYummy test account, same name as CloudYummy Store), `STRIPE_WEBHOOK_SECRET` (unique staging signing secret), and Resend settings. Create the Stripe test-mode webhook endpoint at the actual staging URL `/api/stripe/webhook`, subscribed to `checkout.session.completed`, `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.processing`, `payment_intent.canceled`, `refund.created`, `refund.updated`, and `refund.failed`. The metadata namespace is `store=blinkbox-preview`, `business=BlinkBox`, `channel=gift`. Existing CloudYummy rules remain unchanged. The canonical future public domain is `https://blinkboxai.com`; indexing is disabled until launch approval.

After confirming staging credentials and migration, deploy only a Vercel Preview deployment (never pass `--prod`). Sign in with the authorized admin email, create a fictional test gift in Catalog, open staging, complete Stripe test Checkout, approve the gift, verify signed webhook/ledger, test fulfilment and refund, send queued staging emails from Admin, then close the storefront. Check that no real payment or production record was created.

Local isolated checks:

```sh
pnpm exec tsc --noEmit
pnpm test
BLINKBOX_USE_DEMO_STRIPE_CHECKOUT=1 pnpm build
AUTH_SECRET=blinkbox-local-smoke-only CI=1 pnpm exec playwright test staging-smoke.spec.ts
```

The demo/browser smoke does not exercise the real PostgreSQL transaction layer or the Stripe/Resend integration. Run the signed webhook, concurrency, failure recovery and persisted storefront tests against the staging schema before approving production.
