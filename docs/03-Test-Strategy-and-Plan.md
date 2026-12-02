# Test Strategy & Test Plan

## 1. Purpose

Describe how the Merchant Portal, Staff Portal and Payments API are tested: what is in scope, which test types run where, how environments and data are managed, when testing starts and stops, and how defects are handled.

## 2. Scope

**In scope**

| Area | Features |
|---|---|
| Merchant Portal | Login; onboard new merchant (4-step wizard); field validation; update existing merchant; suspend; parent/child (head office/store) hierarchy: create child, link, unlink, inheritance |
| Staff Portal | Login; create order for a customer; pay by Card (hosted iframe) or Account; OTP verify (valid, invalid, lockout, resend, expiry); confirmation and receipt |
| Payments API | In-store purchase, Direct, POS; Points merchant (earn/redeem); Token merchant (tokenise, pay by token); refunds; negative and auth checks; idempotency |
| Merchant API | Create, partial update, hierarchy, contract (schema) |
| Backend | DynamoDB records for merchants, orders, transactions, OTP |
| AWS checks (manual/assisted) | Account data in S3 after the daily Control-M batch, Lambda triggers, API calls in CloudWatch |

**Out of scope**: performance/load testing, penetration testing, real card networks (sandbox cards only), production.

## 3. Test levels and types

Following the test pyramid: most checks at API level, fewer at UI, a small number of full E2E journeys.

| Type | Where | Tool | When |
|---|---|---|---|
| API / contract | `tests/api` | Playwright request + zod | Every PR (sanity subset), nightly (all) |
| UI functional | `tests/ui` | Playwright + POM | Nightly; sanity subset on PR |
| End-to-end | `tests/e2e` | Playwright, both portals + API + DynamoDB | Nightly |
| Sanity | `tests/sanity` + `@sanity` tags | All of the above | Every PR, before nightly, after each deployment |
| Regression | `@regression` | All | Nightly 6 AM AEST, before release |
| Cross-browser | BrowserStack (Chrome, Edge on Windows 11) | Playwright CDP | Nightly sanity |
| Exploratory API | Postman collections | Postman | New endpoints, defect triage |
| UAT support | Manual with business users | - | Release candidate |

## 4. Environments

| Env | Merchant Portal | Staff Portal | Payments API | Use |
|---|---|---|---|---|
| QA | `https://merchant-qa.example.com` | `https://staff-qa.example.com` | `https://payments-api-qa.example.com` | Main automation target, nightly regression |
| DEV | `https://merchant-dev.example.com` | `https://staff-dev.example.com` | `https://payments-api-dev.example.com` | Early feature checks, sanity after dev deploys |

Selected with `TEST_ENV=qa|dev`. Locally from `.env.qa` / `.env.dev`; in CI from GitHub Environment variables and secrets. `assertNonProd()` stops the run if any URL does not look like QA/DEV.

## 5. Test data approach

- **Generated per test** with `TestDataFactory`: unique trading name, ABN, email and mobile built from `RUN_ID` + worker index + counter, so parallel workers never collide.
- **API-seeded fixtures**: `activeMerchant` and `parentMerchant` are created via API and soft-deleted in teardown.
- **Static reference data** in `test-data/*.json`: merchant templates, sandbox card numbers, transaction matrix, order items.
- **Pre-configured test merchants** per capability: standard, points, token (IDs in env config). Real merchants are never used.
- **Sensitive data**: sandbox PANs only; card numbers, OTPs and tokens masked in logs and notifications.

## 6. Entry and exit criteria

**Entry**
- Build deployed to QA/DEV and health endpoint returns `UP`.
- Sanity suite passes (otherwise the build goes back to dev; no regression run).
- Test accounts, test merchants and DynamoDB access available.
- User stories have acceptance criteria and are refined.

**Exit (release)**
- 100% of `@sanity` and P1 scenarios pass.
- Regression pass rate ≥ 98% with all failures analysed (product bug, env issue or test issue).
- No open Critical/High defects without an agreed workaround or sign-off.
- Flaky tests quarantined with a Jira ticket; quarantine list reviewed.
- Test summary report shared with the product owner and delivery lead.

## 7. Risks and mitigation

| Risk | Impact | Mitigation |
|---|---|---|
| Shared QA environment, data changed by other teams | False failures | Unique data per test, API-seeded fixtures, no shared merchants |
| Async backend (Lambda, DynamoDB) | Timing failures | `waitForRecord` polling with timeouts, no fixed sleeps |
| OTP via SMS cannot be automated | Blocks payment journey | Static OTP in DynamoDB (non-prod only) |
| Real merchants can't be used for payments | No coverage of transaction types | Dedicated standard/points/token test merchants + Payments API |
| UI changes break locators | Maintenance cost | Role/label/test-id locators, POM, AI-assisted failure analysis |
| Environment down at 6 AM | Missed nightly | Health check in sanity, Slack/email alert, manual re-run via `workflow_dispatch` |
| Secrets leaking in logs | Security | Masking utilities, GitHub secrets, BrowserStack network logs off |

## 8. Defect process (Jira)

1. Failure seen in CI -> Slack/email alert with failed test list and report link.
2. Triage the same morning using the trace, screenshot, video and logs: **product bug**, **environment/data issue** or **test script issue**.
3. Product bug -> Jira **Bug** with: summary, environment (QA/DEV + build), steps, expected vs actual, test ID (e.g. `SP-OTP-003`), trace/screenshot attached, correlation ID from the API logs, severity and priority.
4. Severity: Critical (payment/OTP blocked), High (major function wrong, no workaround), Medium (workaround exists), Low (cosmetic).
5. Bug linked to the story; test stays failing (not skipped) until fixed, or is tagged `@quarantine` with the Jira key in the annotation if it blocks the pipeline for a known reason.
6. Fix verified by re-running the automated test on the fixed build; bug closed with the passing run link.
7. Test script issues are fixed in the same day; AI-assisted analysis (Copilot/Claude with trace and logs via MCP) proposes a fix that I review before merge.

## 9. Deliverables

Test strategy (this document), scenario catalogue, automated suites, nightly reports (HTML + Allure), daily status in Slack, sprint test summary, release test summary report.

## 10. Schedule (per sprint)

| Day | Activity |
|---|---|
| Sprint planning / refinement | Review stories, add test scenarios and acceptance criteria, estimate test effort |
| Days 1-6 | Write API tests first, then UI tests as screens become available; daily nightly-run triage |
| Days 7-9 | Full regression, exploratory testing, defect retests |
| Day 10 | Sign-off, test summary, retro actions |
