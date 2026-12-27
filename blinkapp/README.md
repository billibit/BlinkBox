# BlinkBox Product App

`blinkapp/` will contain the Next.js customer/admin product application.

This workspace owns:

- Customer onboarding, budget payment setup, preferences, gift history, feedback, and support.
- Admin catalog, decision review, order, fulfilment, refund, and support workflows.
- Route Handlers, Server Actions, domain services, validation, Drizzle schema, migrations, app scripts, and tests.
- Stripe SetupIntent/Checkout setup mode onboarding and PaymentIntent per-gift charging after admin approval.

The app remains the authority for approvals, payments, orders, fulfilment state, support, and audit history.

## Availability and releases

Keep BlinkBox open 24/7. Reserve the admin closure control for emergencies. Follow the [Preview to Production release workflow](../docs/release.md) for merges to `main`.

## Staging only (not production)

Staging uses the original relational tables in the isolated `blinkbox_staging` PostgreSQL schema. No migration or seed writes to `public`. Preview and staging use Stripe test keys only. Hosted requests never fall back to demo payments or seeded identities. New staging settings currently start closed. During initial setup, a verified admin can open the storefront from `/admin` and leave it open.

From `blinkapp/`, provision the schema and the authorized first admin using the existing local connection configuration:

```sh
node --env-file=.env.local scripts/migrate.mjs
node --env-file=.env.local scripts/staging-admin.mjs YOUR_AUTHORIZED_ADMIN_EMAIL
```

Use the pre-existing Preview environment settings for `AUTH_SECRET`, `POSTGRES_URL` (or its existing BlinkBox alias), `STRIPE_SECRET_KEY` (test), `STRIPE_ACCOUNT_ID` (the BlinkBox sandbox account), `STRIPE_WEBHOOK_SECRET` (unique staging signing secret), and Resend settings. Create the Stripe test-mode webhook endpoint at the actual staging URL `/api/stripe/webhook`, subscribed to `checkout.session.completed`, `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.processing`, `payment_intent.canceled`, `refund.created`, `refund.updated`, and `refund.failed`. The metadata namespace is `store=blinkbox-preview`, `business=BlinkBox`, `channel=gift`. Existing CloudYummy rules remain unchanged. The canonical public origin is `https://www.blinkboxai.com`. Preview remains excluded from indexing.

After confirming staging credentials and migration, deploy only a Vercel Preview deployment (never pass `--prod`). Sign in with a pre-authorized Google administrator account, create a fictional test gift in Catalog, complete Stripe test Checkout, approve the gift, verify signed webhook/ledger, test fulfilment and refund, and check notifications using only a verified, operator-controlled test inbox. Check that no real payment or production record was created. Leave the storefront open after testing.

Local isolated checks:

```sh
pnpm exec tsc --noEmit
pnpm test
BLINKBOX_USE_DEMO_STRIPE_CHECKOUT=1 pnpm build
AUTH_SECRET=blinkbox-local-smoke-only CI=1 pnpm exec playwright test staging-smoke.spec.ts
```

The demo/browser smoke does not exercise the real PostgreSQL transaction layer or the Stripe/Resend integration. Run the signed webhook, concurrency, failure recovery and persisted storefront tests against the staging schema before approving production.

### Preview recommendations and email

In Preview, **Run due schedules** sends up to five eligible shortlists per run to Vercel AI Gateway using the deployment OIDC token and `openai/gpt-4.1-mini`. Each has at most 12 catalog options, style and local preference scores. Names of customers, raw profile notes, addresses, email and payment identifiers stay out of the prompt. Failed model requests leave eligible schedules due. Re-run for retries or additional batches. The app rechecks eligibility and records the model and explanation for manual review. Local and CLI runs use the rules ranking.

Configure `RESEND_API_KEY` (sending only) and `RESEND_FROM_EMAIL` on the Preview branch. New setup, paid order, fulfilment and refund notifications send after commit to verified customer emails. The admin retry action processes up to ten eligible pending messages younger than 23 hours using the original idempotency keys. Sent means provider acceptance. Verify delivery separately in Resend and the test mailbox. Admin login remains Google only.

## Publishing search content

Production opts in only the homepage, about, FAQ, how-it-works, terms, guide directory and published guides. Keep the root noindex default for all other pages. Preview disallows crawling and returns an empty sitemap. Keep the Google verification tag on the Production homepage.

Add reviewed English articles to `lib/guides.ts` with a unique lowercase hyphenated slug, title, description and sections. Omit `publishAt` for immediate publication or set an ISO timestamp with timezone. Deploy through Preview and main before the scheduled date. The first request at or after that instant exposes the article, related link, directory entry and sitemap URL together. Future slugs return 404. Publishing is request-driven and needs no cron or database. This publishes prepared copy only. Search engine discovery and ranking are separate.

Keep examples distinct from inventory. Check budget examples, approval rules and availability against the app before adding entries. Use Search Console for the www URL prefix and submit `sitemap.xml` once. Review indexing errors and search queries there.
