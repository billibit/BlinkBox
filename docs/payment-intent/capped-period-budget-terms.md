# Period Budget Payment Terms And Conditions

> BlinkBox integration note: this is the draft terms reference. For BlinkBox private beta, customer-facing terms must disclose that every AI gift decision still requires admin approval before budget reservation, PaymentIntent creation, charge confirmation, order advancement, or fulfilment.

> Draft template for product and legal review. This document is not legal advice and must be reviewed and approved before customer use.

## 1. Parties

These Period Budget Payment Terms ("Terms") apply between:

- **Customer:** the person or entity authorizing charges to a saved payment method.
- **Merchant:** `[MERCHANT_NAME]`, the merchant authorized to initiate charges under these Terms.
- **Service:** `[PRODUCT_OR_SERVICE_NAME]`.

By accepting these Terms, Customer authorizes Merchant to save Customer's selected payment method and initiate charges under the budget payment described below.

## 2. Authorization To Save Payment Method

Customer authorizes Merchant and its payment processor to securely store the selected payment method for future charges related to the Service.

Merchant will not store raw card numbers or bank account details in its budget system. Merchant stores payment processor references, budget records, and consent evidence.

## 3. Authorization For Off-Session Charges

Customer authorizes Merchant to charge the saved payment method when Customer is not actively present in checkout, as long as each charge complies with these Terms.

Merchant may initiate one or more charges during each configured period. The total amount charged under this budget during a period will not exceed the customer-selected budget for that period unless Customer separately approves an additional payment or a new budget.

## 4. Customer-Selected Budget And Period

Customer selects the maximum amount Merchant may charge under this budget for each period.

Budget payment terms:

| Term | Value |
| --- | --- |
| Merchant | `[MERCHANT_NAME]` |
| Service | `[PRODUCT_OR_SERVICE_NAME]` |
| Maximum budget | `[BUDGET_AMOUNT] [CURRENCY]` |
| Period type | `[WEEKLY / MONTHLY / CUSTOM]` |
| Period start / anchor | `[PERIOD_ANCHOR]` |
| Timezone | `[TIMEZONE]` |
| Minimum budget rule | `[MINIMUM_BUDGET_RULE, e.g. USD monthly minimum is $20.00]` |

The budget resets at the beginning of each new period. Unused budget does not roll over unless Merchant expressly states otherwise in writing.

## 5. Multiple Charges During A Period

Merchant may charge any amount, any number of times, during the active period, provided the cumulative amount charged under this budget does not exceed the budget for that period.

Example: if Customer authorizes a $100 monthly budget and Merchant has already charged $70 during the current month, Merchant may charge up to $30 more under this budget during that same month.

## 6. Over-Budget Amounts

Merchant will not charge any amount above the remaining budget under this budget without additional Customer approval.

If a requested charge exceeds the remaining budget, Merchant may:

- decline the full requested charge;
- charge only the remaining authorized amount if the transaction is divisible and Merchant clearly treats the remaining amount as unpaid;
- ask Customer to approve a one-time top-up payment for the excess amount; or
- ask Customer to approve a new budget with a higher budget or different period.

Any top-up or higher-budget approval requires Customer to be present and take an affirmative approval action.

## 7. Authentication-Required Charges

Some charges may require Customer authentication, such as additional bank or card verification.

If authentication is required, Merchant may send Customer a link or prompt to complete authentication. If Customer does not complete authentication before the request expires, the uncompleted payment will be treated as failed or canceled for that charge.

## 8. Revocation And Cancellation

Customer may revoke this budget at any time by `[REVOCATION_METHOD, e.g. account settings, support link, or written notice]`.

Revocation is effective for future charges after Merchant processes the revocation. Merchant will reject future charge attempts under this budget after revocation.

Revocation does not automatically refund charges that were already completed before revocation.

## 9. Refunds

Refunds are handled according to Merchant's refund policy for the Service.

Unless Merchant states otherwise, a refund does not restore available budget for the same period. This means a refunded charge can still count toward the period's budget.

## 10. Failed Payments

If a charge fails, Merchant may notify Customer and may ask Customer to update the payment method, complete authentication, or approve a different payment.

Merchant will not retry failed payments in a way that causes charges above the active period budget without Customer approval.

## 11. Notifications And History

Merchant will make budget information available to Customer, including:

- budget status;
- selected budget and period;
- remaining budget for the active period;
- charge history;
- cancellation status; and
- over-budget approval requests, if any.

Merchant will notify Customer of successful charges and cancellation using `[NOTIFICATION_CHANNELS, e.g. email, in-product notification, SMS where permitted]`.

## 12. Changes To Budget, Period, Or Terms

Customer may be asked to approve new terms if Customer changes the budget, period, payment method, or other material budget payment terms.

Merchant will keep prior consent records for audit purposes. A new approval may create a new budget record rather than modifying the original consent evidence.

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

Merchant stores budget and consent evidence, including selected budget, period, accepted timestamp, IP address, user agent, and payment processor references for audit and compliance.

## 16. Effective Date

These Terms are effective when Customer accepts them and completes any required payment method setup or authentication.

Version: `[CONSENT_VERSION]`
