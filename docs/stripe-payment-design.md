# BlinkBox Stripe Payment Design

## Decision

Use the capped-period mandate model as BlinkBox's canonical payment design. A user grants BlinkBox authority to charge a saved payment method up to a customer-selected cap for a configured period. The period can be weekly, monthly, or custom. BlinkBox may create one or more off-session gift charges inside the active period cap, and the customer can revoke the mandate.

During private beta, admin approval remains a hard product gate. No cap reservation, PaymentIntent creation, charge confirmation, order advancement, or fulfilment can happen until an admin approves the AI gift decision.

Stripe stores and authenticates the reusable payment method. BlinkBox owns the product mandate: cap amount, currency, period configuration, consent evidence, used/reserved accounting, over-cap handling, cancellation, idempotency, and audit history.

## Stripe Features by Job

| BlinkBox job | Stripe feature | Why |
| --- | --- | --- |
| Save payment method and capture reusable off-session consent | Checkout Session in `setup` mode / SetupIntent | Hosted Stripe setup can save a PaymentMethod to a Customer and support future off-session payments. |
| Record product mandate terms | BlinkBox mandate records | Stripe does not enforce BlinkBox's per-period cap; BlinkBox stores cap, period, consent evidence, status, and accounting. |
| Charge an approved gift event | PaymentIntent with saved Customer payment method | Creates the exact charge after admin approval and atomic cap reservation. |
| Reconcile asynchronous payment state | Stripe webhooks | Webhooks finalize ledger/order state and release or move reserved cap room. |
| Refund a gift | Stripe refund plus BlinkBox ledger entry | Refunds are reconciled in BlinkBox history. By default they do not restore period cap room. |
| Fixed membership fee only | Stripe Subscription | Useful later for membership pricing, but not the core variable gift-charge mandate. |

Payment Links are not the primary MVP integration because BlinkBox needs server-side mandate accounting, admin approval, idempotency, webhook reconciliation, and auditability.

## Canonical Workflow

1. User completes onboarding and selects gift preferences, shipping details, cap amount, currency, period type, period anchor/timezone, and notification preferences.
2. Backend creates or retrieves a Stripe Customer.
3. Backend creates a Checkout setup session or SetupIntent with `usage=off_session`.
4. User accepts the BlinkBox mandate terms and completes Stripe-hosted or Payment Element setup.
5. Stripe webhook confirms setup. BlinkBox stores Stripe references, mandate consent evidence, and the first mandate period row.
6. Schedule/context jobs create AI gift decisions with `approval_status = pending_admin_review`.
7. Admin reviews the decision, user mandate status, active period remaining cap, gift candidate, and risk flags.
8. After admin approval, BlinkBox atomically reserves cap room, creates a PaymentIntent for the approved gift amount, and records idempotency keys.
9. Webhooks move the local charge from reserved/processing to succeeded, failed, canceled, or auth-required.
10. Only after successful payment does the order move to manual fulfilment in private beta.

## Mandate And Cap Accounting

BlinkBox stores money in integer minor units. The mandate record stores the selected cap, currency, period type, interval, anchor, timezone, status, Stripe references, and immutable consent evidence. A separate period row stores used and reserved amounts for the active cap window.

Remaining cap is calculated as:

```text
cap_amount_minor - used_amount_minor - reserved_amount_minor
```

In-flight charges reserve cap room before Stripe PaymentIntent creation. If a charge fails, is canceled, or authentication expires, BlinkBox releases the reservation. If a charge succeeds or is processing, BlinkBox moves reserved room into used room and posts the ledger/order entry.

## Over-Cap And Refund Policy

- BlinkBox must never create an off-session PaymentIntent for an amount above the remaining active period cap.
- If an approved gift exceeds the remaining cap, BlinkBox rejects the charge path and routes the decision back to admin/user approval. Private beta does not silently partial-fulfil a gift.
- A user may approve a one-time on-session top-up or a new higher-cap mandate only through an explicit customer-present approval flow.
- Refunds do not restore cap room in V1 unless a future product decision updates the consent copy and ledger rules.

## Required Webhooks

Handle at least:

- `checkout.session.completed`
- `setup_intent.succeeded`
- `setup_intent.setup_failed`
- `payment_intent.succeeded`
- `payment_intent.processing`
- `payment_intent.payment_failed`
- `payment_intent.canceled`
- `charge.refunded`

Webhook handlers must verify signatures, store processed event IDs, and update Supabase Postgres mandate, ledger, and order state. Stripe state alone is not authoritative for BlinkBox product state.

## Data To Store

Store Stripe references and product mandate evidence, not raw payment details:

- `stripe_customer_id`
- `stripe_payment_method_id`
- `stripe_setup_intent_id`
- optional `stripe_mandate_id`
- `stripe_payment_intent_id`
- `stripe_charge_id`
- mandate cap, currency, period type, interval, anchor, timezone, and status
- consent version, rendered consent hash, accepted timestamp, IP address, and user agent
- period used/reserved amounts and reservation expiry
- webhook event IDs and local idempotency keys

## Guardrails

- Never reserve cap room or create a PaymentIntent before admin approval in private beta.
- Never charge before checking mandate status, remaining cap, gift eligibility, blocked categories, order idempotency, and payment method eligibility.
- Use idempotency keys when creating SetupIntents, Checkout Sessions, PaymentIntents, refunds, reservations, ledger entries, and order transitions.
- Failed PaymentIntents must not create fulfilled orders.
- Failed fulfilment must not create duplicate charges.
- User-facing consent copy must explain saved payment method use, off-session gift charges, cap/period boundaries, multiple charges per period, revocation, over-cap handling, failed/auth-required charges, refunds, and notifications.

For detailed PRD, data model, consent, and Stripe API behavior, see `docs/payment-intent/`.
