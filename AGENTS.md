# BlinkBox Agent Instructions

This file contains repo-wide guidance for coding agents and contributors.

## Repository Boundaries

- `blinkapp/` owns the customer/admin product app, API routes, domain services, database schema, migrations, tests, and app package config.
- `agents/` owns separately deployable agent scripts, adapters, and skills.
- `docs/` owns PRD, architecture, diagrams, MVP scope, payment design, and implementation planning artifacts.

## Operating Rules

- Keep BlinkBox open 24/7. Never close Preview or Production as part of testing, cleanup, deployment, or rollback. Reserve the admin closure control for an explicitly authorized emergency. Preserve an active emergency closure across releases.
- Follow the [release workflow](docs/release.md). After Preview tests pass, merge the tested changes into `main` for Vercel to deploy. Keep environment data and credentials separate.
- Keep approvals, payments, orders, fulfilment state, support, and audit history inside `blinkapp/`.
- Agent skills may recommend, rank, research, or enrich candidates, but they must not charge cards, approve decisions, mutate orders directly, or fulfil purchases without app-side authorization.
- Prefer Postgres-backed MVP scheduling before adding queue infrastructure.
- Use a period budget payment as the canonical payment model: Stripe SetupIntent or Checkout setup mode saves the payment method and captures budget consent; Stripe PaymentIntent charges approved gift events off-session within the active period budget.
- During private beta, every AI gift decision requires admin approval before budget reservation, PaymentIntent creation, charge confirmation, order advancement, or fulfilment.
- Do not run tests, lint, typecheck, build verification, Playwright, or similar validation commands unless the user explicitly asks for them. If verification would be useful, say what should be run instead of running it automatically.
- Fix only the reported issue. Avoid drive-by refactors, speculative improvements, unrelated docs churn, unrelated env/config edits, and broad design changes.
- Do not make design or architecture changes without discussing and confirming them with the user first.

## Minimal Fixes

- Change the smallest set of files that address the actual failure.
- Prove the diagnosis first with the relevant evidence: logs, current UI state, route behavior, database state, headers, or a focused repro.
- Keep docs, env examples, migrations, and config in sync only when the fix requires it.
- Hosting and routing issues such as Vercel root directory, build cache, env placement, or platform `NOT_FOUND` errors should be fixed in Vercel/project settings or deploy workflow when the app works locally. Do not patch unrelated Next.js app code to compensate for platform-level configuration.
- When unsure, ask or state what would change and why it is required before landing speculative edits.

## Avoid Introducing Bugs

- Do not invent env vars. Use names that exist in `.env.example`, `.env.local`, Vercel/Supabase integration output, or `blinkapp/lib/env.ts`.
- Do not trust CLI success messages without evidence. For DB or migration changes, confirm the actual table/column/request path works when verification is requested or necessary.
- Do not duplicate env or database connection logic across files. Prefer the existing env helpers and local service patterns.
- Do not document commands, env vars, or behavior the code does not actually implement.
- Do not assume migration scripts are wired correctly. Read `package.json`, migration files, and the script implementation before applying SQL or telling the user which command works.
- After dependency or package script edits, re-read `package.json` before claiming a script exists.
- Before refactors, schema changes, route changes, idempotency changes, or renames, grep all callers across API routes, app pages, services, workers/scripts, config, and tests.
- Preserve stable idempotency keys for payment, budget, order, webhook, and intake flows. Do not replace deterministic idempotency with random keys.
- For TypeScript unions or parsed request variants, narrow with the correct schema or branch-specific type before reading fields.
- Prefer the smallest verified fix that matches surrounding conventions.
