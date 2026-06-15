# PRD - Capped Period Payment Mandate

> BlinkBox integration note: this is the detailed payment mandate reference. For BlinkBox private beta, every AI gift decision still requires admin approval before cap reservation, PaymentIntent creation, charge confirmation, order advancement, or fulfilment.

| Field | Value |
| --- | --- |
| Status | Draft |
| Last updated | 2026-06-14 |
| Reviewers | _TBD_ |
| Related design | `capped-period-mandate-design.md`, `capped-period-mandate-stripe-api-design.md`, `payment-intent-architecture.md` |
| Related terms | `capped-period-mandate-terms.md` |

## 1. Summary

We will let a customer grant a merchant standing authority to charge their payment method up to a customer-selected maximum amount per configured period. The period can be weekly, monthly, or a custom user-selected window. Within that period the system may charge one or more times, at any time, as long as the cumulative amount stays under the cap. The authority renews automatically at each period boundary and the customer can revoke it at any time.

This is delivered as a **mandate-based, off-session recurring payment with a per-period spending cap**, not an authorization hold. The customer consents once with strong authentication; the system then initiates payments off-session under the stored mandate.

## 2. Background And Problem

Today there is no clean way to support "charge me up to $X per week/month/custom period, whenever you need to, and let me cancel anytime." Teams reach for the wrong primitives:

- **Authorization holds** reserve a fixed sum for a few days and can be captured once. They cannot model variable, repeated charges, they tie up the customer's available credit, and they expire after roughly 7-30 days.
- **Fixed subscriptions** charge a constant amount on a fixed date. They cannot charge a variable amount at an arbitrary time within the period.

We need a usage-friendly authority with a hard per-period ceiling and clean revocation: the pattern the industry calls **Variable Recurring Payments (VRP)** for account-to-account rails and **merchant-initiated transactions (MIT)** under a stored mandate for cards.

## 3. Goals And Non-Goals

### Goals

- Capture a one-time customer consent that authorizes off-session charges up to the customer's selected per-period cap.
- Allow the system to charge any amount, any number of times within the active period, never exceeding the cap.
- Automatically renew the authority at each configured period boundary with the used amount reset.
- Let the customer revoke at any time, with immediate effect.
- Enforce the cap reliably under concurrency and retries.

### Non-Goals

- Replacing fixed-price subscription billing.
- Building a new card-network or banking integration from scratch. We use existing rails/processors.
- Multi-currency caps within a single mandate. V1 is single-currency per mandate.
- Dynamic in-period cap or period changes. These are handled as a V2 enhancement.

## 4. Target Users

- **End customer** - grants, monitors, and revokes the authority; wants confidence in the ceiling and easy cancellation.
- **Merchant/product team** - initiates charges as business events occur; wants a simple, reliable charge call that respects the mandate.
- **Internal billing/operations** - monitors charge success, disputes, and revocations; needs auditability of consent.

## 5. Use Cases

1. **Grant authority.** Customer chooses the maximum cap and authorizes "up to $100 per month," "up to $25 per week," or another supported custom period; completes authentication; mandate becomes active.
2. **Charge within cap.** A business event triggers a $30 charge; system verifies the mandate is active and $30 is remaining cap, charges off-session, records $30 used.
3. **Multiple charges in a period.** Later in the same period, a $50 charge succeeds, bringing total used to $80. A subsequent $40 charge is declined because it would exceed the $100 cap.
4. **Period renewal.** At the weekly, monthly, or custom period boundary the used amount resets to $0; the mandate stays active.
5. **Cancellation.** Customer revokes; all subsequent charge attempts are rejected.
6. **Over-cap charge with customer approval.** If a business event requests more than the remaining cap, the system rejects the over-cap off-session charge and offers a customer-approved path: charge only the remaining authorized amount, collect the overage as an on-session one-time payment, or ask the customer to approve a higher cap/new mandate.

## 6. Requirements

### 6.1 Functional

| ID | Requirement | Priority |
| --- | --- | --- |
| F1 | Customer can create a mandate specifying customer-selected max amount, currency, period type, and anchor. | Must |
| F2 | Mandate creation requires strong customer authentication and stored consent. | Must |
| F3 | The payment method is vaulted; only a token/reference is stored on the mandate. | Must |
| F4 | System can initiate an off-session charge against an active mandate. | Must |
| F5 | A charge is rejected if the mandate is not active. | Must |
| F6 | A charge is rejected if it would push cumulative spend for the period above the cap. | Must |
| F7 | Cumulative used amount resets at each configured period boundary. | Must |
| F8 | Mandate period can be weekly, monthly, or a custom user-selected duration/anchor. | Must |
| F9 | Customer can cancel a mandate at any time; effect is immediate on future charges. | Must |
| F10 | Each charge is idempotent and safe to retry without double-charging. | Must |
| F11 | Off-session charges that require step-up authentication fall back to an on-session confirmation flow. | Should |
| F12 | Customer and operators can view mandate status, cap, remaining amount, and charge history. | Should |
| F13 | Mandate can be paused and resumed without re-consent within network rules. | Could |
| F15 | If a request exceeds the remaining cap, the system must not charge the excess amount off-session under the existing mandate. | Must |
| F16 | A remaining over-cap amount can be collected only through an on-session payment or by approving a new higher-cap mandate. | Should |
| F17 | Mandate service validates customer-selected caps against product limits, but does not choose the cap on the customer's behalf. For USD monthly mandates the minimum is $20.00; weekly/custom and non-USD values are config-driven. | Must |
| F18 | In-flight charges reserve cap room; a reservation has a configurable TTL and is released automatically if the charge is not finalized before expiry. | Must |
| F19 | A charge's currency must match the mandate currency. Mismatched-currency charges are rejected; no implicit conversion in V1. | Must |
| F20 | Period boundaries are computed from a stored anchor and timezone. Reset means charges fall under a new period window. | Must |
| F21 | The system refreshes stored card credentials, such as network tokens/account updater, to reduce failures from expired or reissued cards. | Should |
| F22 | The customer is notified on each successful charge and on cancellation. Consent copy states the cap, period, and that the merchant may initiate multiple charges until revoked. | Should |
| F23 | Mandate expiry is explicitly defined. A mandate enters `EXPIRED` only on a defined trigger, such as permanently invalid credentials or a max term. If no trigger is adopted for V1, remove the `EXPIRED` state. | Must |
| F24 | Pause/resume, if shipped, has defined semantics: pausing blocks charges and freezes the active window; resuming continues the same window without re-consent, within network rules. | Could |
| F25 | Customer must explicitly accept mandate terms before activation. Terms must disclose saved payment method use, off-session charging, customer-selected cap, period boundaries, multiple charges per period, revocation, over-cap handling, refunds, failed/auth-required charges, and notifications. | Must |
| F26 | The system stores tamper-evident consent evidence: consent version, rendered consent text hash, selected cap/currency/period, accepted timestamp, IP address, user agent, Stripe `setup_intent`, Stripe `payment_method`, optional Stripe `mandate`, and customer identifier. | Must |

### 6.2 Non-Functional

| ID | Requirement |
| --- | --- |
| N1 | Cap enforcement is atomic and correct under concurrent charge attempts. |
| N2 | Charge initiation is auditable end to end, including who, when, and under which consent. |
| N3 | Sensitive instrument data never leaves the vault; system stays within PCI boundary assumptions. |
| N4 | Charge API p99 latency stays within agreed SLA with clear, retryable error responses. |
| N5 | Consent and mandate records are retained per compliance/audit requirements. |
| N6 | Asynchronous status callbacks/webhooks are signature-verified and processed idempotently; processed event IDs are stored. |
| N7 | Cap accounting uses integer minor units end to end; charge and mandate currencies must match. |
| N8 | Consent records are immutable after activation. Any cap/period increase or materially different terms create a new consent version and new mandate record rather than mutating the existing one. |

## 7. Solution Overview

A **mandate service** is the authority of record. It holds the cap, period configuration, current period window, running used amount, reserved amount, and status. A **charging service** reads the mandate before every off-session charge and enforces the cap atomically. If the requested amount exceeds the remaining cap, the charging service stops the off-session charge and creates an overage-resolution flow for customer approval. A **consent UI** grants and revokes mandates. A **scheduler** advances period windows and resets counters. Charges route through existing **payment rail adapters** such as card MIT or account-to-account VRP and settle to the **ledger**.

Rail choice:

- **VRP/account-to-account** - the bank enforces the cap and cancellation where available; strongest guarantees and lowest cost.
- **Card MIT** - the network records consent for off-session charges; the application enforces the configured per-period cap.

Architecture and the operational flow - authorize, period charge loop with cap check, reset, cancel - are detailed in the companion design files referenced above.

## 8. Success Metrics

- **Mandate adoption** - number of active mandates created.
- **Charge success rate** - successful off-session charges divided by attempts. Target is high, with step-up fallback minimizing hard failures.
- **Cap-breach incidents** - charges exceeding the cap after settlement. Target is zero.
- **Involuntary churn** - failed renewals due to expired or invalid credentials. Target is low.
- **Cancellation honored latency** - time from revoke to first rejected charge. Target is immediate.
- **Dispute/chargeback rate** on mandate charges. Target is at or below baseline.

## 9. Scope

### In Scope (V1)

Single-currency per-period cap; weekly, monthly, and custom period configuration; $20 minimum cap for USD monthly mandates; off-session charging; over-cap handling through customer top-up or new mandate; automatic period reset; cancellation; idempotent charges; consent capture with SCA; mandate/charge history view.

### Out Of Scope (V1)

Persistent over-cap off-session charges; in-period cap or period edits without customer approval; multi-currency caps; proration for period changes; subscription/plan management.

## 10. Dependencies

- Payment method vault/tokenization service.
- Processor and rail adapters, such as card MIT and ACH/VRP.
- Authentication/SCA capability in the consent surface.
- Scheduler/job infrastructure for period rollover.
- Ledger and event/webhook infrastructure for settlement and status.

## 11. Risks And Mitigations

| Risk | Mitigation |
| --- | --- |
| Cap exceeded under concurrent charges. | Atomic check-and-increment or reserve-then-confirm on the mandate period row. |
| Double charge on retried jobs. | Idempotency key per charge attempt. |
| Charge blocked by SCA step-up. | Fall back to on-session confirmation. |
| Over-cap amount charged without consent. | Hard stop before off-session PaymentIntent creation; require on-session top-up or new mandate consent for the excess. |
| Monthly mandate created below the minimum cap. | Validate cap amount before consent capture or Stripe SetupIntent creation; reject monthly mandates below $20. |
| Customer cancels but charge still goes through. | Authoritative status check on every charge; for VRP, revoke at the bank. |
| Stale/expired card credentials cause renewal failures. | Network tokenization/account updater; proactive customer re-consent. |
| Disputes over what was authorized. | Store consent reference, SCA proof, and signed/rendered mandate evidence. |

## 12. Milestones

| Phase | Deliverable |
| --- | --- |
| M0 | Finalize design, rail decision, and mandate consent copy. |
| M1 | Mandate service: create, store, status, cap/window. |
| M2 | Charging service: off-session charge with atomic cap check, over-cap rejection, and idempotency. |
| M3 | Consent UI: authorize/SCA and cancel; scheduler for period reset. |
| M4 | Observability, history views, and operational dashboards. |
| M5 | Pilot with one rail, then expand. |

## 13. Open Questions

- Do refunds restore room under the active period's cap, or is the cap a hard spend ceiling regardless of refunds?
- Primary rail for V1: card MIT or account-to-account?
- Is pause/resume required in V1 or deferred?
- Exact per-rail constraints and mandate fields on the target platform, such as Intuit PaymentsAuth/UPPI + Wallet, must be confirmed against platform docs.

## 14. References

- `capped-period-mandate-design.md` - architecture, operational flow, validation rules, data model, edge cases.
- `capped-period-mandate-stripe-api-design.md` - Stripe object mapping, consent/SetupIntent flow, over-cap handling, data model, and diagrams.
- `payment-intent-architecture.md` - payment-intent architecture, lifecycle state machine, and create/confirm/capture sequence.
- `capped-period-mandate-terms.md` - draft customer-facing terms template for legal review.
