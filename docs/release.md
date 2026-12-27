# BlinkBox availability and releases

BlinkBox operates 24/7. Keep Preview and Production open during routine work, including after tests finish. A release must preserve the existing storefront state.

## Normal release

1. Develop on a branch and review its Vercel Preview. Use isolated staging data, Stripe test credentials and the staging webhook.
2. Once Preview tests pass, confirm the release includes the tested changes. Check that Production has its own database configuration, payment credentials and webhook. Plan any required schema changes so the live version can continue serving customers.
3. Merge into `main`. With Vercel Git integration enabled, `main` configured as the production branch and automatic domain assignment enabled, Vercel builds the new Production deployment while the current version serves traffic.
4. Confirm the production domain points to the successful deployment before reporting the release complete. If the build fails, keep the current version serving traffic. If a deployed version breaks purchases, restore the last compatible deployment. Leave the storefront setting unchanged.

The merge carries committed code. Preview data, storefront settings, credentials and schema changes require separate handling in Production.

## Emergency closure

Keep the admin control for emergencies such as incorrect charges. Only an authorized admin should suspend new purchases during an incident. Record the reason and affected environment. After the issue is resolved, the admin can reopen purchases. A deployment must never override an emergency closure.

## Production configuration

- Production uses `https://www.blinkboxai.com`. Register `/api/auth/google/callback` on this origin in Supabase alongside the Preview callback. Keep `AUTH_SECRET` unique per deployment environment. Provision authorized admins explicitly. Never promote customer identities.
- The Production-only `POSTGRES_URL` must authenticate as `blinkbox_runtime` on the correct Supabase instance. Requests check the current role and schema. The application uses `blinkbox_production`, per-table RLS policies and grants for select, insert and update only. Keep the existing Preview schema, credentials and advisory lock separate. Do not use the staging migration script for Production.
- Apply reviewed schema changes separately as the database owner before merging. The initial schema uses migrations 0000 through 0004 with the schema qualifiers targeting Production. New production settings start open. Preserve any existing storefront row, including emergency closure. Never copy test billing data, pending emails or catalog fixtures into Production.
- Configure a dedicated restricted live `STRIPE_SECRET_KEY`, expected `STRIPE_ACCOUNT_ID`, and endpoint-specific `STRIPE_WEBHOOK_SECRET` for Production only. Point the live endpoint at `https://www.blinkboxai.com/api/stripe/webhook` for the same eight event types listed in the app README. Live objects use `store=blinkbox-production`, `business=BlinkBox` and `channel=gift`. Keep Preview on test credentials and its own endpoint. Review and approve each gift in the app before charging.
- Use a sending-only `RESEND_API_KEY` and verified `RESEND_FROM_EMAIL` for Production. The admin schedule action uses the deployment's Vercel AI Gateway identity. Do not run the rule-based CLI against Production.
- After deployment confirm the assigned domain, storefront, sign-in, empty or real catalog and provider configuration without initiating live charges. A new environment needs real available gifts before any recommendations can be made.

See [Vercel Git deployments](https://vercel.com/docs/git) and [production domain assignment](https://vercel.com/docs/deployments/promoting-a-deployment).
