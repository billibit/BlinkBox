# Period Budget Payment - Stripe API Design

> BlinkBox integration note: this is the detailed Stripe budget payment reference. For BlinkBox private beta, every AI gift decision still requires admin approval before budget reservation, PaymentIntent creation, charge confirmation, order advancement, or fulfilment.

Implement the PRD with Stripe by saving a customer payment method once, then creating off-session `PaymentIntent`s under a locally enforced customer-selected weekly, monthly, or custom period budget.

Stripe provides the payment primitives, but not a native object that says "this customer may be charged up to $X cumulatively per configured weekly, monthly, or custom period." Responsibility splits:

- **Stripe** stores the payment method, performs rail-level authentication, processes payments, and emits status events.
- **Budget service** is the product contract: customer-selected budget amount, currency, period configuration, amount reserved or used this period, cancellation, audit records, overage handling, and idempotency.

This is not a Subscription or authorization hold. A Subscription charges on a schedule; an authorization hold expires and captures once. This product needs event-driven merchant-initiated charges.

## Stripe API Mapping

| PRD concept | Stripe API object | Local object | Notes |
| --- | --- | --- | --- |
| Customer identity | `Customer` | `customer` | One Stripe customer per platform customer or merchant-customer pair. |
| Authenticated consent to save method | `SetupIntent` | `budget_agreement` | Create with `usage=off_session`; confirm on-session with Payment Element or Checkout setup mode. |
| Vaulted payment method | `PaymentMethod` | `stripe_payment_method_id` | Store only Stripe IDs, never raw PAN or bank details. |
| Rail-level payment mandate | `Mandate` when returned | `stripe_mandate_id` | May exist for bank debits or reusable methods. The product budget still lives locally. |
| Off-session charge | `PaymentIntent` | `budget_charge` | Create and confirm server-side with `off_session=true`. |
| Status updates | Webhook events | `charge_events` | Verify signatures and treat webhooks as the asynchronous source of truth. |

## 2+1 View Diagrams

The Stripe implementation is described with a 2+1 view set:

- **Use Case Diagram:** actors and core user/system goals.
- **System Component Diagram:** runtime components, ownership boundaries, data stores, Stripe APIs, webhook handling, and ledger/reporting integration.
- **Sequence Diagram:** setup and charge sequence, including the over-budget approval branch.

TODO: add the referenced 2+1 diagram assets under `docs/payment-intent/diagrams/` before linking them from this document.

## Budget Creation Flow

1. Customer enters the maximum budget, currency, and period, then accepts product consent text that clearly states the merchant may initiate one or more charges up to the customer-selected budget until revoked.
2. Backend validates product rules before creating Stripe objects. For monthly USD budgets, `budget_amount_minor` must be at least `2000` ($20.00).
3. Backend creates or reuses a Stripe `Customer`.
4. Backend creates a `SetupIntent` with `usage=off_session`, the Stripe customer ID, an off-session-eligible payment method configuration, and metadata linking it to a draft local budget.
5. Frontend confirms the `SetupIntent` with Stripe.js Payment Element. This handles SCA and payment-method-specific budget UX.
6. Backend retrieves the succeeded `SetupIntent`, validates that the saved method is eligible for future off-session merchant-initiated charges, stores `payment_method`, any returned `budget`, budget, currency, and the first period row. The local budget becomes `ACTIVE`.

```ts
const setupIntent = await stripe.setupIntents.create({
  customer: stripeCustomerId,
  usage: "off_session",
  automatic_payment_methods: { enabled: true },
  payment_method_configuration: offSessionPaymentMethodConfigurationId,
  metadata: {
    local_budget_id: draftBudgetId,
    consent_version: "period-budget-v1",
    budget_amount: String(budgetAmountMinor),
    budget_currency: currency,
    period_type: periodConfig.type,
    min_budget_rule:
      periodConfig.type === "MONTHLY" ? "usd-monthly-budget-min-2000" : "none",
  },
});
```

Do not pass `payment_method_types`. Let Stripe use dynamic payment methods configured in the Dashboard. Because this product depends on future off-session charging, use a dedicated payment method configuration for payment methods that support reusable off-session merchant-initiated payments in the target markets. After setup succeeds, reject or route to replacement if the method is not eligible for the budget's charge pattern.

## Consent And Terms

Stripe's `SetupIntent` authenticates and saves the payment method, but the period budget is a product-level agreement owned by the budget service. The customer must accept product terms before the budget becomes `ACTIVE`.

Use `capped-period-budget-terms.md` as the draft customer-facing terms template for legal review and approval.

### Required Consent Copy

The consent surface must state, in customer-visible language:

- The merchant may save the selected payment method and charge it when the customer is not actively in checkout.
- The customer-selected maximum budget, currency, period, anchor/timezone, and when the budget resets.
- The merchant may create one or more charges during each period as long as cumulative spend stays within the budget.
- The merchant will not charge above the budget without additional customer approval.
- The customer can revoke the budget at any time, with immediate effect for future charges.
- Over-budget requests require an on-session top-up payment or approval of a new higher budget.
- Refunds do not restore budget in V1 unless the product decision changes and the consent copy is updated.
- Failed or authentication-required off-session charges can require the customer to complete authentication.
- The customer will receive notifications for successful charges and cancellation.

### Consent Evidence To Store

Store immutable consent evidence with the local budget:

| Evidence | Purpose |
| --- | --- |
| `consent_version` | Identifies the legal/product copy accepted by the customer. |
| `consent_text_hash` | Tamper-evident hash of the rendered consent text. |
| `accepted_at`, `ip_address`, `user_agent` | Online acceptance evidence. |
| `budget_amount_minor`, `currency`, `period_type`, `period_interval_count`, `period_anchor_at`, `period_timezone` | Exact customer-selected budget payment terms. |
| `stripe_setup_intent_id`, `stripe_payment_method_id`, `stripe_budget_id` | Stripe references supporting saved payment method and rail-level budget evidence. |
| `customer_id`, `merchant_id` | Parties bound by the agreement. |

If the customer increases the budget, changes the period, or accepts materially different terms, create a new consent version and new budget record. Do not mutate the original consent evidence.

## Charge Flow

A Stripe `PaymentIntent` is created only after the local budget period has atomically reserved budget for that amount. If the request exceeds the remaining budget, use over-budget handling instead.

```ts
const paymentIntent = await stripe.paymentIntents.create(
  {
    amount: amountMinor,
    currency,
    customer: budget.stripeCustomerId,
    payment_method: budget.stripePaymentMethodId,
    confirm: true,
    off_session: true,
    capture_method: "automatic_async",
    metadata: {
      local_budget_id: budget.id,
      local_charge_id: charge.id,
      merchant_charge_key: merchantChargeKey,
      period_key: charge.periodKey,
    },
  },
  {
    idempotencyKey: `budget-charge:${charge.id}:v1`,
  },
);
```

Do not pass `payment_method_types`. The saved `payment_method`, customer, configuration, and optional `payment_method_configuration` define what Stripe can use.

An off-session `PaymentIntent` can fail or return a state that requires customer authentication. Treat that as an in-flight charge, not a completed failure.

```ts
try {
  const paymentIntent = await createConfirmPaymentIntent(charge);
  return recordStripeResult(charge.id, paymentIntent);
} catch (error) {
  if (error.code === "authentication_required" && error.payment_intent) {
    await markChargeAuthRequired({
      chargeId: charge.id,
      stripePaymentIntentId: error.payment_intent.id,
      reservationExpiresAt: addHours(now(), authRequiredTtlHours),
    });

    return sendCustomerAuthenticationLink({
      chargeId: charge.id,
      paymentIntentClientSecret: error.payment_intent.client_secret,
    });
  }

  return failCharge(charge.id, error);
}
```

The customer authentication link should complete the same `PaymentIntent`. If the authentication link expires or the customer abandons the flow, cancel the `PaymentIntent`, release the reservation, and mark the local charge `FAILED` or `CANCELED`.

## Over-Budget Handling

When a request is above the remaining budget, split the business decision from the payment decision. The default behavior is to reject the over-budget request and ask for customer approval. Proceed off-session only when the merchant explicitly marks the request as divisible and accepts partial fulfillment semantics.

```ts
const remaining =
  period.budgetAmountMinor -
  period.usedAmountMinor -
  period.reservedAmountMinor;

if (amountMinor <= remaining) {
  return createOffSessionBudgetCharge(amountMinor);
}

const authorizedAmount = Math.max(remaining, 0);
const overageAmount = amountMinor - authorizedAmount;

if (
  authorizedAmount > 0 &&
  request.allowPartialCharge &&
  request.isDivisible
) {
  await createOffSessionBudgetCharge(authorizedAmount);
}

return createOverageRequest({
  budgetId: budget.id,
  requestedAmountMinor: amountMinor,
  authorizedAmountMinor:
    request.allowPartialCharge && request.isDivisible ? authorizedAmount : 0,
  overageAmountMinor:
    request.allowPartialCharge && request.isDivisible
      ? overageAmount
      : amountMinor,
  resolutionOptions: ["ON_SESSION_TOP_UP", "NEW_HIGHER_BUDGET"],
});
```

One-time top-up uses a customer-present `PaymentIntent` for the excess. A higher-budget approval creates a new customer-approved budget record, depending on scope. Never create an `off_session=true` `PaymentIntent` above the remaining budget.

Partial over-budget handling must be explicit in merchant and customer history: show the original requested amount, the amount charged under the existing budget, and the overage. If top-up is declined or expires, fulfillment must remain pending, partial, or reversed according to the merchant's product rules. Do not silently treat partial collection as full success.

## Local Data Model

### `budgets`

| Field | Purpose |
| --- | --- |
| `id`, `merchant_id`, `customer_id` | Stable local authority referenced by all charges. |
| `stripe_customer_id`, `stripe_payment_method_id`, `stripe_setup_intent_id`, `stripe_mandate_id` | Stripe references. `stripe_mandate_id` is nullable. |
| `budget_amount_minor`, `currency` | Customer-selected single-currency budget for the configured period. Monthly USD budgets must be at least `2000` ($20.00). |
| `period_type`, `period_interval_count`, `period_anchor_at`, `period_timezone` | Period definition, such as weekly every 1 week or monthly every 1 month from a customer-selected anchor. |
| `status` | `ACTIVE`, `PAUSED`, `CANCELED`, `EXPIRED`. `PAUSED` blocks new charges and freezes the active period window until resume. `EXPIRED` is used only when a defined expiry trigger occurs. |
| `consent_version`, `consent_text_hash`, `accepted_at`, `ip_address`, `user_agent` | Audit proof for the product-level budget authority. |

### `budget_periods`

| Field | Purpose |
| --- | --- |
| `budget_id`, `period_key`, `period_start`, `period_end` | One row per computed budget window. |
| `used_amount_minor` | Amount finalized as successful or processing charges. |
| `reserved_amount_minor` | Amount held for in-flight Stripe `PaymentIntent`s, including authentication fallback. |
| `version` | Optimistic concurrency token if not using row locks. |

### `budget_charges`

| Field | Purpose |
| --- | --- |
| `id`, `budget_id`, `merchant_charge_key` | Unique request identity. Enforce uniqueness on `(budget_id, merchant_charge_key)`. |
| `amount_minor`, `currency`, `period_key` | Amount and budget window. |
| `stripe_payment_intent_id`, `stripe_latest_charge_id` | Stripe reconciliation. |
| `status` | `RESERVED`, `PROCESSING`, `SUCCEEDED`, `AUTH_REQUIRED`, `FAILED`, `CANCELED`, `OVER_BUDGET_REJECTED`, `PARTIALLY_CHARGED`. |
| `reservation_expires_at` | Deadline for auth-required or stuck in-flight reservations before cancellation and release. |

### `overage_requests`

| Field | Purpose |
| --- | --- |
| `id`, `budget_id`, `merchant_charge_key` | Links the over-budget decision to the original merchant event and preserves idempotency. |
| `requested_amount_minor`, `authorized_amount_minor`, `overage_amount_minor` | Separates what was requested, what can be charged under the budget, and what needs customer approval. |
| `resolution_type` | `ON_SESSION_TOP_UP`, `NEW_HIGHER_BUDGET`, or `DECLINED`. |
| `stripe_payment_intent_id`, `replacement_budget_id` | Stores the resulting top-up `PaymentIntent` or newly approved budget. |
| `status` | `PENDING_CUSTOMER_ACTION`, `APPROVED`, `SUCCEEDED`, `FAILED`, `EXPIRED`, `DECLINED`. |

## State Mapping

| Result | Local charge state | Next action |
| --- | --- | --- |
| Amount exceeds remaining budget | `OVER_BUDGET_REJECTED` or `PARTIALLY_CHARGED` | No reservation for the excess amount. Optional reservation only for the authorized partial amount. |
| `payment_intent.succeeded` | `SUCCEEDED` | Move reserved amount to used; post ledger entry and show in history. |
| `payment_intent.processing` | `PROCESSING` | Keep reservation until success or failure webhook. |
| `authentication_required` | `AUTH_REQUIRED` | Keep short-lived reservation; send authentication link. |
| `payment_failed` or terminal decline | `FAILED` | Release reservation. No retry unless the merchant submits a new charge request. |
| `canceled` | `CANCELED` | Release reservation and notify merchant/customer if appropriate. |

## Concurrency And Idempotency

- **Local idempotency first.** The merchant must provide `merchant_charge_key`. Return the existing charge for retries with the same key.
- **Atomic budget reservation.** In a serializable transaction or row-level lock, verify budget status, create the period row if needed, and check `used + reserved + amount <= budget`.
- **Overage idempotency.** If an over-budget request is retried with the same `merchant_charge_key`, return the existing overage request instead of creating another customer action.
- **Stripe idempotency second.** Use a deterministic Stripe idempotency key based on the local charge ID, so retries do not create multiple `PaymentIntent`s.
- **Webhook idempotency.** Store Stripe event IDs and make finalization transitions idempotent.
- **Rollover safety.** Prefer period rows over mutating a single counter. A scheduler can pre-create or close periods, but charge-time logic must compute the authoritative period from the stored anchor and timezone.

## Payment Method Eligibility

Not every dynamic payment method is appropriate. The saved method must support future off-session use and the expected merchant-initiated charge pattern in the target market.

Use this policy:

1. Configure eligible methods in the Stripe Dashboard or via `payment_method_configuration`.
2. Create `SetupIntent`s against that configuration.
3. After confirmation, inspect the saved `PaymentMethod` and any returned Stripe `Mandate`.
4. Reject activation if the method is not reusable off-session for this budget. Ask the customer to choose a different method.
5. Keep method eligibility rules configurable by market, currency, and period type.

## Period Configuration

Stripe does not need a new `SetupIntent` for each week, month, or custom period. The recurring period is a local schedule that decides which budget window a charge belongs to. The saved method remains reusable until revoked, expired, or replaced.

| Period type | Example config | Window calculation |
| --- | --- | --- |
| `WEEKLY` | `interval=week`, `interval_count=1`, `anchor=2026-06-14T00:00:00-07:00` | Every 7-day weekly window from the anchor in the budget timezone. |
| `MONTHLY` | `interval=month`, `interval_count=1`, `anchor_day=14`, `timezone=America/Los_Angeles`, `min_budget_amount_minor=2000` | Calendar month-style windows anchored to the selected day; reject USD monthly budgets below $20. |
| `CUSTOM` | `interval=day`, `interval_count=10`, or `interval=week`, `interval_count=2` | User-selected rolling windows from the anchor, subject to product min/max limits. |

When the user changes the budget or period after consent, treat it as a new agreement unless legal/compliance confirms the change can be made without re-consent. The clean implementation creates a new `SetupIntent`-backed budget record with the new terms.

## Minimum Budget Validation

The customer chooses the maximum budget. The budget service validates that customer-selected value against product limits such as the $20/month minimum before creating a `SetupIntent`, and before approving any new higher budget created from an overage flow. These are product rules, not Stripe API constraints.

```ts
function validateBudgetTerms({ budgetAmountMinor, currency, periodConfig }) {
  if (
    currency === "usd" &&
    periodConfig.type === "MONTHLY" &&
    budgetAmountMinor < 2000
  ) {
    throw new ValidationError(
      "Monthly budget must be at least $20.00",
    );
  }
}
```

## Cancellation And Revocation

Cancellation is local and immediate: set the budget status to `CANCELED` in the budget service and reject every future charge before calling Stripe. If the saved Stripe payment method is used for other active products, keep the Stripe object but stop using it for this budget. For payment methods with rail-level budget status, call the relevant Stripe or rail operation as best-effort cleanup, but do not depend on it for budget enforcement.

## Security And Compliance

- Use the latest Stripe API version and server-side Stripe SDK. Keep Stripe keys in a secrets vault; prefer restricted API keys scoped to Customers, SetupIntents, PaymentIntents, PaymentMethods, Mandates, and event retrieval.
- Never expose secret or restricted keys in the browser. Frontend only receives publishable keys and SetupIntent or PaymentIntent client secrets.
- Verify the `Stripe-Signature` header on every webhook.
- Do not put PII, raw consent text, or sensitive financial data in Stripe metadata. Store only stable local identifiers and non-sensitive configuration.
- Use separate Stripe accounts or keys per environment where possible.

## Open Decisions

- **Setup surface:** Checkout setup mode is simpler; `SetupIntent` plus Payment Element gives more control over budget consent UX. For this PRD, using `SetupIntent` directly is acceptable.
- **Overage UX:** Decide whether to support partial authorized charge plus top-up, top-up for the full requested amount, or a new higher budget.
- **Refund accounting:** Recommended V1 behavior is that refunds do not restore budget, keeping the budget a hard initiated-spend ceiling for the period. If that changes, add explicit negative adjustments to the period ledger.
- **Auth-required reservation TTL:** Pick a short product TTL, such as 24 hours, then cancel the `PaymentIntent` and release budget if the customer does not authenticate.
- **Payment method eligibility:** Confirm which enabled Stripe payment methods support the required off-session behavior in target markets, then constrain via `payment_method_configuration`.
