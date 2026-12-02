# Architecture Overview

## Goals

1. One framework for UI, API and E2E, so a journey can mix them (create a merchant by API, use it in the UI, verify in DynamoDB).
2. Tests read like business steps; locators and waits live in page objects.
3. Every test is independent and can run in parallel on any shard.
4. Same code runs on QA and DEV, locally, in Docker, in GitHub Actions and on BrowserStack, controlled by config only.

## Layer diagram

```
+----------------------------------------------------------------------------+
|  TESTS     tests/ui   tests/e2e   tests/api   tests/sanity                 |
|            tags: @sanity @regression @api @e2e @ui                         |
+----------------------------------------------------------------------------+
|  FIXTURES  fixtures/index.ts -> one `test` object                          |
|    L4 data.fixture     data factory, activeMerchant, parentMerchant        |
|    L3 pages.fixture    merchant/staff contexts (storageState) + POs        |
|    L2 backend.fixture  paymentsApi, merchantApi, dynamo, otp               |
|    L1 env.fixture      env config, runId (worker scope)                    |
+-------------------------------------+--------------------------------------+
|  PAGE OBJECTS                       |  API CLIENTS                         |
|  BasePage (abstract)                |  BaseApiClient (abstract)            |
|  ├ BaseLoginPage                    |    token cache, headers, logging,    |
|  │  ├ MerchantLoginPage             |    retry on 5xx token calls          |
|  │  └ StaffLoginPage                |  ├ PaymentsApiClient                 |
|  ├ MerchantSearch / Onboarding      |  │   instore / direct / POS,         |
|  ├ MerchantDetails / Hierarchy      |  │   points, token, refund           |
|  ├ OrderCreate / Payment / Otp      |  └ MerchantApiClient                 |
|  └ OrderConfirmation                |      CRUD, hierarchy                 |
|  PaymentMethod (interface)          |                                      |
|  ├ CardPayment                      |  zod schemas:                        |
|  └ AccountPayment                   |    transaction, merchant, error      |
|  Components: Toast, ConfirmDialog,  |                                      |
|    DataTable, SideNav               |                                      |
+-------------------------------------+--------------------------------------+
|  UTILS   dynamoDbHelper · otpHelper · testDataFactory · logger             |
|          masking · waitUtils (pollUntil, withRetry) · schemaValidator      |
|          apiAssertions · dateUtils · notificationHelper (Slack, email)     |
+----------------------------------------------------------------------------+
|  CONFIG  environments.ts (.env.qa / .env.dev / CI secrets) · timeouts      |
|          constants (tags, enums, storageState) · browserstack.ts           |
+----------------------------------------------------------------------------+
|  RUNTIME playwright.config.ts · global-setup.ts · Docker                   |
|          GitHub Actions · BrowserStack · Allure/HTML/JUnit · Slack/Email   |
+----------------------------------------------------------------------------+
         |                      |                         |
   Merchant Portal         Staff Portal          Payments / Merchant API
   (QA / DEV URL)          (QA / DEV URL)            + DynamoDB (AWS)
```

## Folder tree

```
merchant_portal_playwright_framework/
├── .github/workflows/
│   ├── pr-sanity.yml              # lint + typecheck + @sanity on every PR
│   └── nightly-regression.yml     # 6 AM AEST cron, 4 shards, BrowserStack, notify
├── api/
│   ├── clients/BaseApiClient.ts
│   ├── clients/PaymentsApiClient.ts
│   ├── clients/MerchantApiClient.ts
│   └── schemas/{transaction,merchant}.schema.ts
├── components/{Toast,ConfirmDialog,DataTable,SideNav}.ts
├── config/
│   ├── environments.ts            # TEST_ENV=qa|dev -> typed EnvConfig
│   ├── browserstack.ts            # caps + wss endpoint
│   ├── constants.ts               # tags, enums, storageState paths
│   └── timeouts.ts
├── fixtures/{env,backend,pages,data}.fixture.ts, index.ts
├── pages/
│   ├── base/{BasePage,BaseLoginPage}.ts
│   ├── merchant/{MerchantLogin,MerchantSearch,MerchantOnboarding,MerchantDetails,MerchantHierarchy}Page.ts
│   └── staff/{StaffLogin,OrderCreate,Payment,Otp,OrderConfirmation}Page.ts
│       └── payment/{PaymentMethod,CardPayment,AccountPayment}.ts
├── scripts/notify-results.ts
├── test-data/{merchants,cards,transactions,staff-orders}.json
├── tests/
│   ├── ui/        merchant-login, merchant-onboarding, merchant-update,
│   │              merchant-hierarchy, windows-and-dialogs
│   ├── e2e/       staff-order-payment, otp-workflow, merchant-to-order
│   ├── api/       payments-transactions, points-transactions, token-transactions,
│   │              payments-negative, merchant-api
│   └── sanity/    critical-path
├── utils/  dynamoDbHelper, otpHelper, testDataFactory, logger, masking, waitUtils,
│           schemaValidator, apiAssertions, dateUtils, notificationHelper
├── global-setup.ts  playwright.config.ts  tsconfig.json  eslint.config.mjs
├── Dockerfile  docker-compose.yml  .dockerignore
└── .env.qa.example  .env.dev.example  package.json
```

## Key design decisions

| Decision | Why |
|---|---|
| **POM + fixtures** instead of `new Page()` in each test | Fixtures build page objects on demand, give each test a clean context and handle teardown. Tests just ask for `onboarding` or `paymentPage`. |
| **Layered fixtures** (env -> backend -> pages -> data) | Each layer only depends on the one below. API-only tests never start a browser. Worker-scoped fixtures (env, DynamoDB client) are created once per worker. |
| **Two browser contexts** (`merchantContext`, `staffContext`) | The portals are different origins with different users. A cross-portal E2E gets two isolated sessions in one test. |
| **storageState from global-setup** | Log in once per run instead of once per test, which removes a full login from every UI test. |
| **API for setup, UI for the behaviour under test** | `activeMerchant` is created via API in about a second; only the update/hierarchy screen is driven in the UI. Faster and less flaky. |
| **DynamoDB verification** | The UI can show "success" while the backend didn't persist correctly. Reading the record closes that gap. |
| **`pollUntil` instead of sleeps** | Records are written asynchronously (Lambda). Polling with a timeout is faster and stable. |
| **Static OTP in DynamoDB** | Avoids reading SMS. Guarded so it can only run when URLs look like QA/DEV. |
| **zod schemas** | One schema gives both a runtime contract check and a TypeScript type for the response. |
| **Config by environment variables** | Same code on QA/DEV, local/CI/Docker/BrowserStack. Secrets never in the repo. |

## Execution flow (one UI test)

1. `playwright.config.ts` loads; `global-setup.ts` checks the env is non-prod and saves `.auth/merchant-admin.json` and `.auth/staff-user.json`.
2. Worker starts: `env` and `dynamo` worker fixtures are created.
3. Test asks for `merchantDetails` + `activeMerchant` -> fixture creates a merchant via API, opens a context with the merchant storageState, builds the page object.
4. Test drives the UI, then asserts on the DynamoDB record.
5. Teardown: test merchant soft-deleted, context closed. On failure: trace, screenshot and video kept; Allure/HTML updated.
