# Merchant & Staff Portal - Playwright Automation Framework

Playwright + TypeScript framework covering UI, API and end-to-end testing for two internal web apps and the Payments API:

- **Merchant Portal** - onboard new merchants, update existing merchants, manage parent/child (head office/store) merchants.
- **Staff Portal** - staff create orders for customers, take payment by **Card** or **Account**, verify with **OTP**.
- **Payments API** - in-store, direct and POS transactions, plus **Points** and **Token** merchant setups.

> Reference build: this repo rebuilds the structure and approach of the framework I worked on for interview preparation. Company names, URLs, table names and credentials are placeholders.

## Tech stack

| Area | Tools |
|---|---|
| Test runner | Playwright Test 1.x, TypeScript (strict) |
| Design | Page Object Model, layered Playwright fixtures, component objects |
| API | Playwright `APIRequestContext`, zod schema validation, Postman for exploratory checks |
| Backend checks | Amazon DynamoDB (AWS SDK v3 `client-dynamodb` + `lib-dynamodb`) |
| OTP | Static OTP written to DynamoDB (QA/DEV only) |
| CI/CD | GitHub Actions: PR sanity, nightly regression at 6 AM, 4-way sharding |
| Cross-browser | BrowserStack Automate (Playwright CDP endpoint) |
| Containers | Docker (official Playwright image), docker-compose |
| Reports | Playwright HTML, Allure, JUnit XML, JSON summary |
| Notifications | Slack incoming webhook + SMTP email summary on failure |
| Quality | ESLint (typescript-eslint + eslint-plugin-playwright), `tsc --noEmit` |

## Quick start

```bash
npm ci
npx playwright install --with-deps chromium
cp .env.qa.example .env.qa        # fill in local test credentials (never commit)
npm run typecheck && npm run lint
npm run test:qa                    # everything on QA
npm run sanity:qa                  # quick sanity on QA
TEST_ENV=dev npm run regression    # regression on DEV
npm run api                        # API project only
npm run report:html                # open the HTML report
```

## npm scripts

| Script | What it does |
|---|---|
| `typecheck` / `lint` | `tsc --noEmit` and ESLint |
| `test:qa` / `test:dev` | Full run against QA or DEV |
| `sanity` / `regression` | Filter by `@sanity` / `@regression` tag |
| `api` | Only the `api` project (no browser) |
| `e2e` | Only `tests/e2e` |
| `test:browserstack` | Runs UI projects on BrowserStack (Chrome, Edge on Windows 11) |
| `test:quarantine` | Runs tests tagged `@quarantine` (flaky, non-blocking) |
| `docker:build` / `docker:test` / `docker:sanity` | Build the image and run in a container |
| `notify` | Sends the Slack/email summary from `reports/json/results.json` |

## Tags

`@sanity` critical path · `@regression` full suite · `@api` API only · `@e2e` cross-page journeys · `@ui` single-page UI · `@merchant` / `@staff` portal · `@quarantine` known flaky (excluded by default).

## Folder structure (short)

```
config/      env loader (qa/dev), timeouts, constants, BrowserStack caps
pages/       BasePage, BaseLoginPage, merchant/*, staff/*, staff/payment/* (PaymentMethod)
components/  Toast, ConfirmDialog, DataTable, SideNav
fixtures/    env -> backend -> pages -> data (merged into one `test`)
api/         BaseApiClient, PaymentsApiClient, MerchantApiClient, zod schemas
utils/       dynamoDbHelper, otpHelper, testDataFactory, logger, masking, waitUtils,
             schemaValidator, apiAssertions, dateUtils, notificationHelper
test-data/   merchants, cards (sandbox), transactions matrix, order items
tests/       ui/ e2e/ api/ sanity/
scripts/     notify-results.ts
.github/workflows/  pr-sanity.yml, nightly-regression.yml
```

See `docs/` for architecture, strategy, scenarios, API design, OTP method, CI/CD, standards, reporting and interview notes.
