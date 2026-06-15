# Payment Intent - Architecture Notes

> BlinkBox integration note: this is the generic payment-intent reference. For BlinkBox private beta, every AI gift decision still requires admin approval before budget reservation, PaymentIntent creation, charge confirmation, order advancement, or fulfilment.

The payment-intent pattern works as one stateful object that tracks a single attempt to move money from create through authorize, capture, settle, and refund.

The intent service is the spine. The client never touches a processor directly; it talks to the intent service, which drives the intent. Sensitive instrument detail goes to the vault and comes back as a token so the system stays out of PCI scope. The intent service orchestrates risk checks, routes to the right rail, and settlement posts to the ledger. Status flows back asynchronously over webhooks.

The final period-budget diagrams are maintained as the 2+1 view set in `capped-period-budget-stripe-api-design.md`.

## 1. Lifecycle State Machine

The state machine keeps the pattern safe to retry. It begins at `requires_payment_method`, advances as the method is attached and confirmed, optionally detours through `requires_action`, then runs through the processor. Automatic capture goes straight to `succeeded`; manual capture parks at `requires_capture` until capture. Any pre-processing state can move to `canceled`, and a successful charge can later be `refunded`.

## 2. Create To Confirm To Capture Sequence

Happy path across actors:

1. Client creates the intent and gets back an ID and client secret.
2. Client tokenizes the payment method with the vault.
3. Client confirms with that token.
4. Intent service authorizes and captures against the processor.
5. Processor settles funds to the ledger.
6. Client learns the outcome through a webhook rather than polling.

This is the generic payment-intent pattern. The Stripe-specific budget payment design uses `SetupIntent` to save a reusable off-session credential, then creates a fresh `PaymentIntent` for each actual charge.
