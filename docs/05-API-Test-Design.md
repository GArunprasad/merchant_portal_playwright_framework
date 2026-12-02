# API Test Design - Payments & Merchant APIs

## Why API-level testing for payments

We could not run transactions against real merchants. Instead, the QA/DEV environments have **dedicated test merchants**, each configured for one capability, and the tests drive the **Payments API** directly. This gives full coverage of transaction types in seconds, without the UI, and every case is automated.

## Test merchant setups

| Merchant (env key) | Configuration | Used for |
|---|---|---|
| Standard (`STANDARD_MERCHANT_ID`) | Card + account payments, no loyalty, no tokenisation | In-store, Direct, POS, refunds, negative cases |
| Points (`POINTS_MERCHANT_ID`) | Loyalty enabled: 1 point per $1 earned; 1000 points = $10 redemption | Earn and redeem points |
| Token (`TOKEN_MERCHANT_ID`) | Tokenisation enabled: card stored once as a token, charged by token | Tokenise card, pay by token (Direct, POS), token scope |

## Transaction types

| Type | Meaning | Required fields |
|---|---|---|
| `INSTORE_PURCHASE` | Customer pays at the merchant's store, staff-assisted | `storeId` |
| `DIRECT` | Card-not-present / online purchase initiated by the merchant system | - |
| `POS` | Purchase from a POS terminal | `terminalId`, `storeId` |

## Transaction matrix (`test-data/transactions.json`)

| ID | Merchant | Type | Amount (AUD) | Expected |
|---|---|---|---|---|
| API-TXN-001 | Standard | In-store | 150.00 | 201 APPROVED |
| API-TXN-002 | Standard | Direct | 899.99 | 201 APPROVED |
| API-TXN-003 | Standard | POS | 45.50 | 201 APPROVED |
| API-TXN-004 | Points | In-store | 200.00 | APPROVED, points earned |
| API-TXN-005 | Points | POS | 80.00 | APPROVED |
| API-TXN-006 | Token | Direct | 349.00 | APPROVED by token |
| API-TXN-007 | Token | POS | 19.95 | APPROVED by token |

Standard rows run as a data-driven loop in `payments-transactions.spec.ts`; points and token rows are covered by dedicated specs with extra checks.

## Other API cases

| ID | Scenario | Expected |
|---|---|---|
| API-TXN-008 | In-store helper sends store ID | 201, `storeId` echoed |
| API-TXN-009 | POS without terminal ID | 400 `TERMINAL_ID_REQUIRED` |
| API-TXN-010 | GET transaction after create | Same body as create |
| API-TXN-011 | Full refund of direct purchase | 201; DynamoDB `refundedAmount` = 60 |
| API-PTS-001 | In-store on points merchant | `pointsEarned` = 200, balance increases by 200, DynamoDB `loyaltyMemberId`, `pointsEarned` |
| API-PTS-002 | Redeem 1000 points on $80 POS | Charged amount $70, `pointsRedeemed` = 1000 |
| API-PTS-003 | Redeem more than balance | 422 `INSUFFICIENT_POINTS` |
| API-PTS-004 | Standard merchant | No `loyalty` block |
| API-TOK-001 | Tokenise Visa, pay Direct by token | Masked PAN `411111******1111`, token ACTIVE; DynamoDB stores token, never the PAN |
| API-TOK-002 | Reuse token for two POS payments | Both 201 |
| API-TOK-003 | Invalid token | 422 `INVALID_TOKEN` |
| API-TOK-004 | Token used by another merchant | 403 |
| API-NEG-001/002 | Zero / negative amount | 400 `INVALID_AMOUNT` |
| API-NEG-003 | Unknown merchant | 404 `MERCHANT_NOT_FOUND` |
| API-SEC-001 | No bearer token | 401 |
| API-SEC-002 | Same reference sent twice | 409 `DUPLICATE_REFERENCE`, original transaction ID (no double charge) |
| API-MER-001 | Create merchant | 201, schema valid, PENDING_APPROVAL, DynamoDB record |
| API-MER-002 | PATCH one field | Only that field changes |
| API-MER-003 | Create child | `parentMerchantId` set, capabilities inherited |

## What every transaction test validates

1. **HTTP status** - `verifyStatus(response, 201)` prints the body when it fails.
2. **Headers** - JSON content type and `x-correlation-id` (used to find the request in CloudWatch logs).
3. **Schema** - `expectSchema(TransactionResponseSchema, body)` with zod: IDs, enums for type/status, ISO dates, `authorisationCode` pattern, optional `loyalty` and `token` blocks, masked PAN pattern.
4. **Business values** - merchant ID, type, status, reference echoed; `verifyAmount` compares in cents to avoid floating-point issues (`45.5` vs `45.50`).
5. **DynamoDB record** - `dynamo.waitForRecord(transactionTable, { transactionId })` and compare merchant, type, status, reference and amount with the API response.
6. **Security** - no clear card number in the response or in DynamoDB; token merchant never receives a PAN in the payment call.

```ts
const response = await paymentsApi.createTransaction(payload);
await verifyStatus(response, 201);
verifyHeaders(response);
const body = expectSchema(TransactionResponseSchema, await response.json());
expect(body).toMatchObject({ merchantId, transactionType: tc.type, status: tc.expectedStatus });
verifyAmount(body.amount, tc.amount);

const record = await dynamo.waitForRecord(env.aws.transactionTable, { transactionId: body.transactionId });
expect(record).toMatchObject({ merchantId, transactionType: tc.type, status: tc.expectedStatus });
```

## Client design

- `BaseApiClient` (abstract): OAuth client-credentials token (cached, refreshed 60 s before expiry, retried on 5xx), common headers, `X-Correlation-Id` per request, `X-Test-Run` = RUN_ID, masked request/response logging, `get/post/put/patch/delete` helpers.
- `PaymentsApiClient`: `createTransaction`, `inStorePurchase`, `directPurchase`, `posPurchase`, `pointsTransaction`, `tokeniseCard`, `tokenTransaction`, `getTransaction`, `refund`, `getLoyaltyBalance`.
- `MerchantApiClient`: `createMerchant`, `getMerchant`, `updateMerchant`, `setStatus`, `linkChild`, `getChildren`, `deleteTestMerchant`.
- Payloads come from `TestDataFactory.transaction()` so every request has a unique `reference`.

## DynamoDB verification

`utils/dynamoDbHelper.ts` uses AWS SDK v3 `DynamoDBDocumentClient` (plain JS objects, no AttributeValue maps):

| Method | Use |
|---|---|
| `getItem(table, key)` | Strongly consistent read |
| `waitForRecord(table, key, predicate?, timeout?)` | Polls until the record exists and matches (e.g. status PAID). Handles async writes by Lambda |
| `updateItem(table, key, changes)` | Builds a `SET` expression from an object. Used for static OTP and forcing expiry |
| `putItem`, `deleteItem`, `queryByIndex` | Setup, cleanup, lookups by GSI (e.g. orders by merchant) |
| `setStaticOtp({ otpKey })` | Non-prod OTP override (see OTP document) |

Credentials: GitHub OIDC role in CI (`aws-actions/configure-aws-credentials`), AWS profile locally. The test role only has read/write on the QA/DEV test tables.

## Postman's role

Postman collections were used for exploratory checks on new endpoints and for reproducing defects with developers. Once an endpoint was stable, the cases moved into the Playwright API suite so they run in CI.
