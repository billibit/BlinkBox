# Capped Period Mandate - Payment Design

> BlinkBox integration note: this is the detailed payment mandate reference. For BlinkBox private beta, every AI gift decision still requires admin approval before cap reservation, PaymentIntent creation, charge confirmation, order advancement, or fulfilment.

A customer grants standing authority to charge up to a maximum amount per configured period. The system may charge at any time within that period, the authority renews at the period boundary, and the customer can cancel.

## What Payment System Fits

This is not an authorization hold. A hold reserves a fixed sum on a card for a few days and can be captured once; it cannot model "charge any amount, any number of times, up to X, until canceled."

The primitive is a **mandate**: a stored, customer-consented authority for the merchant to initiate off-session payments under defined constraints.

Two concrete implementations of the same pattern:

- **Variable Recurring Payments (VRP)**: account-to-account/open-banking. The bank stores the mandate and enforces the per-period cap and cancellation. This has the strongest guarantees and lowest cost where available.
- **Card MIT**: a stored card credential plus a recurring/unscheduled mandate. The network records consent for off-session charges; the application enforces the configured cap.

In both cases, save the payment method once with SCA/strong consent, then initiate each payment off-session. The customer is absent at charge time, which is exactly what off-session credentials are for.

## Architecture

The mandate service is the authority of record. It holds the cap, the period configuration, and the status. Per-window `used` and `reserved` amounts live in period rows. The charging service reads the mandate before every off-session charge. A scheduler rolls each window. The consent UI both grants and revokes.

See the 2+1 view diagrams in `capped-period-mandate-stripe-api-design.md` for the use case diagram, system component diagram, and sequence diagram.

## Operational Flow

Authorize once to create an active mandate. Every charge trigger checks that the mandate is still active and the amount fits the remaining cap, charges off-session, then adds to the used amount. Each period boundary resets the counter; cancellation moves the mandate to a terminal state.

The detailed charge sequence is covered in the Stripe API design sequence diagram and charge-flow section.

## Data Model

This is the canonical, rail-agnostic model. All money is stored as integer **minor units** such as cents. The cap counter does **not** live on the mandate. It lives in per-window period rows so `used` and in-flight `reserved` amounts can be tracked and enforced atomically.

### Mandate (Authority Of Record)

| Field | Notes |
| --- | --- |
| `mandateId` | Stable ID referenced by every charge. |
| `customerId`, `paymentMethodToken` | Who, and the vaulted instrument. Never store raw PAN. |
| `capAmountMinor`, `currency` | Configured per-period cap, in minor units. |
| `periodType`, `periodIntervalCount`, `periodAnchorAt`, `periodTimezone` | Weekly, monthly, or custom period definition. Boundaries are computed from the anchor in the mandate timezone. |
| `status` | `ACTIVE`, `PAUSED`, `CANCELED`, `EXPIRED`. |
| `consentRef` | Proof of SCA/signed mandate for disputes and audit. |

The mandate holds no running total. `EXPIRED` and `PAUSED` semantics are defined in the PRD. If expiry or pause behavior is undecided for V1, omit those states rather than leaving them dangling.

### Mandate Period (One Row Per Cap Window)

| Field | Notes |
| --- | --- |
| `mandateId`, `periodKey`, `periodStart`, `periodEnd` | One row per computed cap window. `periodKey` examples: `2026-W25`, `2026-06`, `2026-06-14_10d`. |
| `usedAmountMinor` | Finalized successful/processing charges. |
| `reservedAmountMinor` | Held for in-flight charges, including auth-required fallback. |
| `version` | Optimistic-concurrency token if not using row locks. |

Remaining cap is:

```text
capAmountMinor - usedAmountMinor - reservedAmountMinor
```

### Charge

| Field | Notes |
| --- | --- |
| `chargeId`, `mandateId` | Links the charge to its authority. |
| `amountMinor`, `currency`, `periodKey` | Amount and cap window being charged against. |
| `status` | One enum across all docs: `RESERVED`, `PROCESSING`, `SUCCEEDED`, `AUTH_REQUIRED`, `FAILED`, `CANCELED`, `OVER_CAP_REJECTED`, `PARTIALLY_CHARGED`. |
| `reservationExpiresAt` | Deadline for auth-required or stuck reservations. |

## Rules And Edge Cases

- **Atomic cap enforcement.** Use reserve-then-confirm. In one serializable transaction or row lock, verify status, ensure the requested amount fits remaining cap, then increment `reserved`. This prevents concurrent triggers from both passing.
- **Idempotency per attempt.** Every charge carries an idempotency key. Replaying the same key returns the same intent instead of creating a second one or silently failing.
- **Off-session step-up.** A charge can require customer authentication. Keep the cap reservation while sending the customer to an on-session confirmation flow. If it expires, release `reserved`.
- **Cancellation is immediate and authoritative.** Set status `CANCELED`; the active check rejects all subsequent charges. For VRP, also revoke the mandate at the bank.
- **Refunds and cap room.** Default V1 recommendation is that refunds do not restore cap room. This keeps the cap a true customer-facing spend ceiling.
- **Period rollover.** Charge-time logic computes the authoritative `periodKey` under a new period row. The scheduler can pre-create windows, but cannot be the only source of correctness.
- **Target platform mapping.** In PaymentsAuth/UPPI-style systems this maps to a saved Wallet token plus off-session mandate evidence.
