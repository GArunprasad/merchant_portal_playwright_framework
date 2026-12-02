# Coding Standards & Best Practices

## TypeScript

- `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noUnused*` on. `npm run typecheck` must pass before a PR.
- No `any`; API responses are typed through zod schemas (`z.infer`).
- Enums/const objects for statuses, transaction types and tags (`config/constants.ts`), never magic strings.
- Explicit return types on public methods.

## ESLint

`typescript-eslint` (type-checked) + `eslint-plugin-playwright`. Key rules:
- `no-floating-promises` - every Playwright call is awaited.
- `playwright/no-wait-for-timeout` - no `waitForTimeout` sleeps.
- `playwright/no-force-option` - no `{ force: true }` clicks hiding real problems.
- `playwright/no-focused-test` - no `test.only` in commits (also `forbidOnly` in CI).
- `playwright/no-conditional-in-test` - no if/else in tests; branching belongs in page objects or data.
- `playwright/expect-expect` - every test asserts (`expect*`, `verify*`).
- `no-console` - use the logger, which masks sensitive data.

## Locators

Priority: `getByRole` > `getByLabel` > `getByPlaceholder` > `getByText` > `getByTestId` (`data-testid`) > CSS. No XPath, no index-based or style-based selectors. Frames via `frameLocator`. Locators are defined in page object constructors.

## Page objects

- Extend `BasePage`; implement `path` and `waitForLoaded()`.
- Public methods are business actions (`onboard`, `update`, `pay`, `enterOtp`), returning data the test needs (IDs) rather than locators where possible.
- Assertions that describe the page state (`expectStatus`, `expectPaid`) are allowed in page objects; the test decides *what* to check.
- No test data inside page objects; it's passed in.
- Shared widgets are components (`Toast`, `ConfirmDialog`, `DataTable`, `SideNav`).

## Tests

- One behaviour per test; ID in the title (`MP-ONB-001 ...`) matching the scenario catalogue.
- Tags via the `tag` option: `@sanity`, `@regression`, `@api`, `@e2e`, `@ui`, `@merchant`, `@staff`.
- `test.step` for readable reports in long journeys.
- Independent: create own data via factory/fixtures; never rely on test order.
- Use web-first assertions (`await expect(locator).toHaveText()`), which retry automatically.
- Backend checks with `waitForRecord`, never fixed sleeps.

## Waits and retries

- No hard waits. Use auto-waiting actions, web-first assertions and `pollUntil` for async backends.
- `withRetry` only for infrastructure calls (token endpoint 5xx), never around assertions.
- Playwright `retries: 2` in CI; a test passing on retry is reported as flaky and reviewed.

## Data and secrets

- Unique data from `TestDataFactory`; reference data in `test-data/*.json`.
- Sandbox card numbers only. Mask PANs, account numbers, OTPs, tokens, passwords in all output.
- Secrets only in `.env.<env>` (git-ignored) or GitHub secrets.

## Git and reviews

- Branch per story (`feature/MPP-123-merchant-update-tests`), PR with sanity green.
- PR checklist: IDs/tags set, no `test.only`, no sleeps, data cleaned up, locators follow priority, scenario catalogue updated.
- AI-suggested fixes (Copilot/Claude) are reviewed like any other change before merge.

## Naming

| Item | Convention | Example |
|---|---|---|
| Page object | `<Name>Page.ts`, PascalCase class | `MerchantOnboardingPage` |
| Spec | kebab-case `.spec.ts` | `otp-workflow.spec.ts` |
| Fixture | camelCase | `merchantDetails`, `activeMerchant` |
| Test ID | `<AREA>-<FEATURE>-<NNN>` | `SP-OTP-003` |
