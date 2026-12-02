# Scenario Catalogue

Each ID matches the test title in code, so a failure in Slack or Allure maps straight to this list.

## Merchant Portal - Login (`tests/ui/merchant-login.spec.ts`)

| ID | Scenario | Steps | Expected result | Tags |
|---|---|---|---|---|
| MP-UI-001 | Admin login | Open login, enter valid admin credentials, Sign in | Lands on `/merchants`, "Merchants" heading visible | @ui @merchant @sanity @regression |
| MP-UI-002 | Invalid password | Enter valid user + wrong password | Error "Invalid username or password", stays on `/login` | @ui @merchant @regression |
| SP-UI-001 | Staff login | Open Staff Portal login, valid staff credentials | Lands on `/orders`, "New order" visible | @ui @staff @sanity @regression |

## Merchant Portal - Onboard new merchant (`merchant-onboarding.spec.ts`)

| ID | Scenario | Steps | Expected result | Tags |
|---|---|---|---|---|
| MP-ONB-001 | Onboard new merchant | Merchants > Onboard merchant; fill Business details, Contact & address, Settlement; review; Submit | Toast "Merchant submitted for approval"; new `MER-` ID shown; status Pending Approval; DynamoDB merchant record has same trading name, ABN, email, status `PENDING_APPROVAL`, `createdBy` = admin | @ui @merchant @regression @sanity |
| MP-ONB-002 | Mandatory fields | Leave trading name and ABN empty, Next | Field errors shown; stays on Business details | @regression |
| MP-ONB-003 | ABN format | ABN = 5 digits | "Enter a valid 11 digit ABN" | @regression |
| MP-ONB-004 | Duplicate ABN | Use ABN of an existing merchant | "already registered" error | @regression |
| MP-ONB-005 | Agreement in new tab | Click "View merchant agreement" | New tab opens agreement page; original tab still on wizard | @regression |

## Merchant Portal - Update existing merchant (`merchant-update.spec.ts`)

| ID | Scenario | Steps | Expected result | Tags |
|---|---|---|---|---|
| MP-UPD-001 | Update contact & category | Open merchant (API-created), Edit, change contact name/phone/category, Save | Toast "Merchant updated"; UI shows new values; DynamoDB record updated and `updatedAt` later than before | @regression @sanity |
| MP-UPD-002 | Discard edits | Edit name, Cancel, confirm "Discard changes?" | Original value kept | @regression |
| MP-UPD-003 | Suspend merchant | Enter reason, Suspend, accept browser confirm | Status Suspended in UI and API | @regression |

## Merchant Portal - Parent/child merchants (`merchant-hierarchy.spec.ts`)

| ID | Scenario | Steps | Expected result | Tags |
|---|---|---|---|---|
| MP-HIE-001 | Onboard child store | Onboard with "store of existing merchant" + parent ID | Child listed under parent, settlement "Inherited from parent"; DynamoDB `parentMerchantId` = parent | @regression @sanity |
| MP-HIE-002 | Link existing merchant | Parent hierarchy > Link existing store > enter ID > Link | Child row visible; API children list contains it | @regression |
| MP-HIE-003 | Child shows parent | Link via API, open child hierarchy | Parent link shows parent ID | @regression |
| MP-HIE-004 | Self-link blocked | API link parent to itself | 422 `INVALID_HIERARCHY` | @regression |
| MP-HIE-005 | Unlink store | Link, then Unlink + confirm | Child list empty | @regression |

## Staff Portal - Order and payment (`tests/e2e/staff-order-payment.spec.ts`)

| ID | Scenario | Steps | Expected result | Tags |
|---|---|---|---|---|
| SP-E2E-001 | Order + Card (Visa) + OTP | New order: merchant, customer, items, reference > Continue; Payment: Card, fill iframe fields, Pay, confirm; set static OTP in DynamoDB, enter OTP | "Payment successful", status PAID, "ending 1111", receipt `RCP-`; DynamoDB order PAID with method CARD and total; transaction APPROVED with same amount; no clear PAN stored | @e2e @staff @regression |
| SP-E2E-002 | Order + Account + OTP | Same, pay by Account (account no., BSB, name, authorisation checkbox) | PAID, "Account ****1234"; DynamoDB method ACCOUNT | @e2e @staff @regression |
| SP-E2E-003 | Order + Mastercard | Same with Mastercard sandbox card | PAID | @e2e @staff @regression |
| SP-E2E-004 | Declined card | Pay with decline test card, enter OTP | "Payment declined"; order status FAILED in DynamoDB | @regression |
| SP-E2E-005 | Receipt in new tab | Complete payment, View receipt | New tab shows receipt for the same order ID | @regression |

## Staff Portal - OTP workflow (`otp-workflow.spec.ts`)

Before each: create order, pay by card, land on Verify payment.

| ID | Scenario | Steps | Expected result | Tags |
|---|---|---|---|---|
| SP-OTP-001 | Masked destination | Read destination text | Shows `*******123`, not full mobile | @regression |
| SP-OTP-002 | Wrong OTP | Set static OTP, enter different code | "The code you entered is incorrect", "2 attempts left" | @regression |
| SP-OTP-003 | Lockout | 3 wrong codes | "Too many incorrect attempts"; DynamoDB OTP status LOCKED | @regression |
| SP-OTP-004 | Resend | Resend code | New `issuedAt`, `resendCount` = 1; new static OTP accepted | @regression |
| SP-OTP-005 | Expired | Set `expiresAt` in the past, enter static OTP | "This code has expired. Request a new code." | @regression |

## Cross-portal E2E (`merchant-to-order.spec.ts`)

| ID | Scenario | Expected result | Tags |
|---|---|---|---|
| E2E-001 | Onboard merchant in Merchant Portal -> approve via API -> Staff Portal order paid by Account with OTP | Order PAID for the new merchant ID in UI and DynamoDB | @e2e @regression |

## Sanity (`tests/sanity/critical-path.spec.ts`)

| ID | Check | Expected |
|---|---|---|
| SAN-001 | Merchant Portal up, session valid | Merchant list shows rows |
| SAN-002 | Staff Portal up | Create order form and total visible |
| SAN-003 | Payments API health | 200, `status: UP` |
| SAN-004 | DynamoDB reachable | Seed standard merchant is ACTIVE |
| SAN-005 | Card payment with OTP | Order PAID |

Plus every test tagged `@sanity` in other files (MP-UI-001, SP-UI-001, MP-ONB-001, MP-UPD-001, MP-HIE-001, API-TXN-008, API-PTS-001, API-TOK-001, API-SEC-001, API-MER-001).

## Windows, tabs and dialogs (`windows-and-dialogs.spec.ts`)

| ID | Scenario | Expected |
|---|---|---|
| WIN-001 | Switch tabs with `context.pages()` / `bringToFront()` | 2 pages, then 1 after close |
| WIN-002 | `window.open` popup (Print quote) | Popup title contains "Quote" |
| WIN-003 | Native confirm dialog | Dialog captured and accepted; message logged |
| WIN-004 | In-app modal | Handled as a normal locator |

## API scenarios

See *API Test Design* for API-TXN-001..011, API-PTS-001..004, API-TOK-001..004, API-NEG-001..003, API-SEC-001..002 and API-MER-001..003.

## Coverage summary

| Suite | Tests |
|---|---|
| UI (Merchant + Staff login, onboarding, update, hierarchy, windows/dialogs) | 20 |
| E2E (order/payment, OTP, cross-portal) | 11 |
| API (transactions, points, token, negative, merchant) | 23 |
| Sanity file | 5 |
| **Total in this reference repo** | **59** (15 tagged/selected as sanity) |
