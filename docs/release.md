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

## Current staging limitations

The staging implementation initializes new storefront settings as closed. An authorized admin can open staging once and leave it open. The staging database and Stripe services explicitly reject Production, and the Vercel migration step targets only the staging Preview branch. Resolve these blockers before merging that implementation for live purchases.

See [Vercel Git deployments](https://vercel.com/docs/git) and [production domain assignment](https://vercel.com/docs/deployments/promoting-a-deployment).
