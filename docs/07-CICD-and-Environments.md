# CI/CD, Environments, BrowserStack & Docker

## Pipelines (GitHub Actions)

| Workflow | Trigger | What runs | Blocks |
|---|---|---|---|
| `pr-sanity.yml` | Every pull request to `main`/`develop`, or manual with env choice | `typecheck` + `lint`, then `@sanity` on chromium + api in the Playwright container | PR merge |
| `nightly-regression.yml` | Cron daily 6 AM AEST, or manual (env, tag filter, BrowserStack on/off) | `@regression\|@sanity` in 4 parallel shards; quarantine job; BrowserStack sanity; merged report; notify | Release sign-off |

### Cron and time zones

GitHub cron is always **UTC**. The project team was in Melbourne, so 6:00 AM AEST (UTC+10) = 20:00 UTC the previous day:

```yaml
on:
  schedule:
    - cron: '0 20 * * *'   # 06:00 AEST. During AEDT (UTC+11) this is 07:00 local; use '0 19 * * *' Oct-Apr.
```

For 6 AM IST it would be `30 0 * * *`. Results are ready when the team starts, and failures are already in Slack.

### Nightly flow

```
cron 20:00 UTC
  ├─ regression shard 1/4 ┐
  ├─ regression shard 2/4 │  each: npm ci -> AWS OIDC -> playwright test --shard=n/4
  ├─ regression shard 3/4 │        upload blob-report + allure-results
  ├─ regression shard 4/4 ┘
  ├─ quarantine (continue-on-error, @quarantine only)
  ├─ browserstack (Chrome + Edge, Windows 11, @sanity)
  └─ report-and-notify
        merge-reports -> HTML + JSON, Allure report, upload artifacts
        if regression failed -> Slack + email summary
```

### Secrets and variables

- **GitHub Environments** `qa` and `dev` each hold their own variables (portal and API URLs, table names, test merchant IDs) and secrets (users, passwords, API client, static OTP, BrowserStack, Slack webhook, SMTP).
- The job declares `environment: ${{ inputs.environment || 'qa' }}`, so the same workflow targets QA or DEV.
- AWS access uses **OIDC** (`aws-actions/configure-aws-credentials` with `AWS_TEST_ROLE_ARN`); no long-lived AWS keys.

## Environments (QA / DEV)

`config/environments.ts`:
- `TEST_ENV=qa|dev` chooses the environment (default qa).
- Loads `.env.qa` or `.env.dev` locally; in CI the same keys come from the environment, so no file is needed.
- Exposes one typed, frozen `EnvConfig` with `merchantPortalUrl`, `staffPortalUrl`, `paymentsApiUrl`, `merchantApiUrl`, users, API client, AWS tables, static OTP, test merchant IDs, notification settings.
- Fails fast with a clear message if a required key is missing.
- `assertNonProd()` refuses to run if any URL doesn't look like QA/DEV.

| Key | QA | DEV |
|---|---|---|
| `MERCHANT_PORTAL_URL` | https://merchant-qa.example.com | https://merchant-dev.example.com |
| `STAFF_PORTAL_URL` | https://staff-qa.example.com | https://staff-dev.example.com |
| `PAYMENTS_API_URL` | https://payments-api-qa.example.com | https://payments-api-dev.example.com |
| `DDB_*_TABLE` | qa-otp-store, qa-merchant, qa-orders, qa-transactions | dev-... |

## Parallel runs and sharding

- `fullyParallel: true`: tests inside a file also run in parallel.
- Workers: 4 per runner in CI (`PW_WORKERS`), Playwright default locally.
- **Sharding**: `--shard=n/4` across 4 runners, so 4 x 4 = 16 tests run at once. Each shard writes a **blob report**; `merge-reports` combines them into one HTML/JSON report.
- **Isolation** that makes this safe:
  - Each test gets a new browser context (cookies/storage isolated); sessions come from storageState files.
  - Unique test data per test (`RUN_ID` + worker index + counter).
  - API-seeded merchants per test with teardown.
  - No test depends on another test's result or order.
- Result: about 50% shorter execution time than the earlier single-runner setup.

## BrowserStack

- Playwright connects to BrowserStack's CDP endpoint: `connectOptions.wsEndpoint = wss://cdp.browserstack.com/playwright?caps=...` (see `config/browserstack.ts`).
- Caps: browser, version, OS, build name (CI run number, so all sessions group together), project name, `browserstack.networkLogs: false` to keep payment payloads out of vendor logs.
- Projects `browserstack-chrome` and `browserstack-edge` are only registered when `RUN_ON_BROWSERSTACK=true`, so a normal run never uses BrowserStack minutes by accident.
- `BROWSERSTACK_USERNAME` / `BROWSERSTACK_ACCESS_KEY` come from secrets. For apps reachable only inside the network, BrowserStack Local can be enabled (`BROWSERSTACK_LOCAL=true`).
- Run: `npm run test:browserstack` or the nightly job.

## Docker

- `Dockerfile` uses the official `mcr.microsoft.com/playwright:v<version>-noble` image (Node, browsers and OS libraries included). The tag matches the `@playwright/test` version.
- `npm ci` layer is cached; source copied after.
- `docker-compose.yml` services: `tests` (full suite, `SHARD` variable), `sanity`, `api`. Reports are mounted back to the host.
- CI jobs run inside the same image (`container:`), so local Docker, CI and teammates' machines behave the same.

```bash
docker compose run --rm sanity
TEST_ENV=dev SHARD=2/4 docker compose run --rm tests
```

## Notifications

- `scripts/notify-results.ts` reads `reports/json/results.json` (merged from all shards), builds a summary (env, suite, passed/failed/flaky/skipped, duration, failed test titles, links to the CI run and report).
- **Slack**: posts Block Kit message to an incoming webhook (`SLACK_WEBHOOK_URL`).
- **Email**: HTML summary via SMTP (nodemailer) to the QA distribution list.
- Sent only when something failed (set `NOTIFY_ON=always` for a daily summary). Card numbers are masked, no payloads or OTPs.

## Quality gates

| Gate | Where | Rule |
|---|---|---|
| Static | PR | `tsc --noEmit` and ESLint must pass |
| Smoke/sanity | PR and after each deploy | 100% `@sanity` pass |
| Regression | Nightly / release | ≥ 98% pass, all failures triaged; no Critical/High open |
| Flaky | Weekly | Tests that pass only on retry are reviewed; repeated offenders moved to `@quarantine` with a Jira ticket |
