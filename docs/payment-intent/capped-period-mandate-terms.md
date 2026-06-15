# Capped Period Payment Mandate Terms And Conditions

> BlinkBox integration note: this is the draft terms reference. For BlinkBox private beta, customer-facing terms must disclose that every AI gift decision still requires admin approval before cap reservation, PaymentIntent creation, charge confirmation, order advancement, or fulfilment.

> Draft template for product and legal review. This document is not legal advice and must be reviewed and approved before customer use.

## 1. Parties

These Capped Period Payment Mandate Terms ("Terms") apply between:

- **Customer:** the person or entity authorizing charges to a saved payment method.
- **Merchant:** `[MERCHANT_NAME]`, the merchant authorized to initiate charges under these Terms.
- **Service:** `[PRODUCT_OR_SERVICE_NAME]`.

By accepting these Terms, Customer authorizes Merchant to save Customer's selected payment method and initiate charges under the capped payment mandate described below.

## 2. Authorization To Save Payment Method

Customer authorizes Merchant and its payment processor to securely store the selected payment method for future charges related to the Service.

Merchant will not store raw card numbers or bank account details in its mandate system. Merchant stores payment processor references, mandate records, and consent evidence.

## 3. Authorization For Off-Session Charges

Customer authorizes Merchant to charge the saved payment method when Customer is not actively present in checkout, as long as each charge complies with these Terms.

Merchant may initiate one or more charges during each configured period. The total amount charged under this mandate during a period will not exceed the customer-selected cap for that period unless Customer separately approves an additional payment or a new mandate.

## 4. Customer-Selected Cap And Period

Customer selects the maximum amount Merchant may charge under this mandate for each period.

Mandate terms:

| Term | Value |
| --- | --- |
| Merchant | `[MERCHANT_NAME]` |
| Service | `[PRODUCT_OR_SERVICE_NAME]` |
| Maximum cap | `[CAP_AMOUNT] [CURRENCY]` |
| Period type | `[WEEKLY / MONTHLY / CUSTOM]` |
| Period start / anchor | `[PERIOD_ANCHOR]` |
| Timezone | `[TIMEZONE]` |
| Minimum cap rule | `[MINIMUM_CAP_RULE, e.g. USD monthly minimum is $20.00]` |

The cap resets at the beginning of each new period. Unused cap does not roll over unless Merchant expressly states otherwise in writing.

## 5. Multiple Charges During A Period

Merchant may charge any amount, any number of times, during the active period, provided the cumulative amount charged under this mandate does not exceed the cap for that period.

Example: if Customer authorizes a $100 monthly cap and Merchant has already charged $70 during the current month, Merchant may charge up to $30 more under this mandate during that same month.

## 6. Over-Cap Amounts

Merchant will not charge any amount above the remaining cap under this mandate without additional Customer approval.

If a requested charge exceeds the remaining cap, Merchant may:

- decline the full requested charge;
- charge only the remaining authorized amount if the transaction is divisible and Merchant clearly treats the remaining amount as unpaid;
- ask Customer to approve a one-time top-up payment for the excess amount; or
- ask Customer to approve a new mandate with a higher cap or different period.

Any top-up or higher-cap approval requires Customer to be present and take an affirmative approval action.

## 7. Authentication-Required Charges

Some charges may require Customer authentication, such as additional bank or card verification.

If authentication is required, Merchant may send Customer a link or prompt to complete authentication. If Customer does not complete authentication before the request expires, the uncompleted payment will be treated as failed or canceled for that charge.

## 8. Revocation And Cancellation

Customer may revoke this mandate at any time by `[REVOCATION_METHOD, e.g. account settings, support link, or written notice]`.

Revocation is effective for future charges after Merchant processes the revocation. Merchant will reject future charge attempts under this mandate after revocation.

Revocation does not automatically refund charges that were already completed before revocation.

## 9. Refunds

Refunds are handled according to Merchant's refund policy for the Service.

Unless Merchant states otherwise, a refund does not restore available cap for the same period. This means a refunded charge can still count toward the period's cap.

## 10. Failed Payments

If a charge fails, Merchant may notify Customer and may ask Customer to update the payment method, complete authentication, or approve a different payment.

Merchant will not retry failed payments in a way that causes charges above the active period cap without Customer approval.

## 11. Notifications And History

Merchant will make mandate information available to Customer, including:

- mandate status;
- selected cap and period;
- remaining cap for the active period;
- charge history;
- cancellation status; and
- over-cap approval requests, if any.

Merchant will notify Customer of successful charges and cancellation using `[NOTIFICATION_CHANNELS, e.g. email, in-product notification, SMS where permitted]`.

## 12. Changes To Cap, Period, Or Terms

Customer may be asked to approve new terms if Customer changes the cap, period, payment method, or other material mandate terms.

Merchant will keep prior consent records for audit purposes. A new approval may create a new mandate record rather than modifying the original consent evidence.

## 13. Payment Method Updates

Merchant or its payment processor may receive updated payment method credentials, such as updated card expiration details, from card networks or account updater services. These updates may keep the payment method usable for authorized charges under these Terms.

## 14. Disputes And Support

If Customer does not recognize a charge or believes a charge exceeded these Terms, Customer should contact Merchant at:

- Support URL: `[SUPPORT_URL]`
- Support email: `[SUPPORT_EMAIL]`
- Support phone: `[SUPPORT_PHONE]`

Customer may also have rights under applicable card network, bank, or payment method rules.

## 15. Privacy And Data

Merchant handles personal data according to `[PRIVACY_POLICY_NAME_OR_URL]`.

Merchant stores mandate and consent evidence, including selected cap, period, accepted timestamp, IP address, user agent, and payment processor references for audit and compliance.

## 16. Effective Date

These Terms are effective when Customer accepts them and completes any required payment method setup or authentication.

Version: `[CONSENT_VERSION]`
