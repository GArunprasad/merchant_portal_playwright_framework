# Interview Talking Points

## 2-minute framework explanation

"At Latitude I worked on a Playwright framework in TypeScript that I built from scratch with Page Object Model and Playwright fixtures. It covered UI, API and end-to-end testing for two internal web apps and the Payments API.

The first app is the Merchant Portal, where we onboard new merchants through a four-step wizard, update existing merchants, and manage parent and child merchants, like a head office with its stores. The second is the Staff Portal, where staff create an order for a customer, take payment by card or by account, and complete it with an OTP.

For the OTP, we couldn't read SMS in automation, so I used a static OTP method. The app generates the OTP as normal, the test waits for the OTP record in DynamoDB, overwrites the value with a known code, and enters it. It only runs in QA and DEV, with a guard in the code. I also use DynamoDB to verify the backend after each action: merchant, order and transaction records.

We couldn't run payments on real merchants, so for API testing we had test merchants set up for each capability: a standard merchant, a points merchant and a token merchant. The API suite covers in-store, direct and POS transactions, earning and redeeming points, and tokenised payments. Each test checks the status, the schema, the amounts and the DynamoDB record.

The structure is layered: config for QA and DEV with separate Staff and Merchant Portal URLs, page objects, typed fixtures for environment, API clients, page objects and test data, and a utils layer for DynamoDB, OTP, test data, logging and masking, and notifications.

It runs in GitHub Actions: a quick sanity suite on every pull request, and a full regression every day at 6 AM, sharded across four machines in Docker. We also run on BrowserStack for Chrome and Edge. Results go to Allure and HTML reports, and failures trigger Slack and email alerts. We reached about 80% automation coverage, and parallel runs cut execution time by about half.

On top of that, I set up MCP-connected agents with GitHub Copilot and Claude to analyse failed tests from the traces and logs and suggest fixes. I reviewed each fix before merge, which resolved over 50 failing scripts."

## Short version (30 seconds)

"It's a Playwright TypeScript framework with POM and fixtures covering UI, API and E2E for a Merchant Portal and a Staff Portal. Key parts are a static OTP approach through DynamoDB, backend checks in DynamoDB, API tests for in-store, direct, POS, points and token transactions on test merchants, and GitHub Actions with a 6 AM nightly run, Docker sharding, BrowserStack, and Slack and email alerts."

---

## Likely questions and answers

> Answers are in first person so you can practise them out loud. Change any detail that doesn't match what you remember from the real project.

### 1. Why POM plus fixtures, not just POM?

"POM keeps locators and actions in one place, so when the UI changes I fix one class. Fixtures solve the other half: creating those objects and cleaning up. A test just asks for `onboarding` or `paymentPage` and Playwright builds them for that test with a fresh context. I layered the fixtures: environment, then API clients and DynamoDB, then page objects with logged-in sessions, then test data like an `activeMerchant` that's created by API and deleted after the test. API tests use only the lower layers, so they never open a browser."

```ts
export const pagesTest = backendTest.extend<PageFixtures>({
  merchantContext: async ({ browser, contextOptions }, use) => {
    const ctx = await browser.newContext({ ...contextOptions, storageState: StorageState.merchantAdmin });
    await use(ctx);
    await ctx.close();
  },
  merchantPage: async ({ merchantContext }, use) => use(await merchantContext.newPage()),
  merchantDetails: async ({ merchantPage }, use) => use(new MerchantDetailsPage(merchantPage)),
});
```

### 2. How did you handle OTP?

"With a static OTP. The real flow still runs: we press Pay, the OTP service creates the OTP record in DynamoDB. My helper waits for that record, updates the OTP value to a known code from a secret, resets attempts and the expiry, and then the test types that code. Because only the value changes, I can still test wrong code, lockout after three attempts, resend and expiry. There's a guard that throws if the URLs aren't QA or DEV, and the IAM role can only write to the non-prod table."

### 3. How do parallel runs and test isolation work?

"`fullyParallel` is on, with four workers per machine and four shards in CI. Isolation comes from four things. Each test gets a new browser context. Sessions are loaded from storageState saved once in global setup. Every test creates its own data with a unique ID built from the run ID, the worker index and a counter. Merchants needed for setup are created through the API in a fixture and deleted in teardown. No test depends on another, so any test can land on any shard."

### 4. How did you deal with flaky tests?

"First I find the cause from the trace. Most flakiness came from three things: fixed waits, weak locators and async backend writes. I removed `waitForTimeout` (it's blocked by ESLint), switched to role and label locators and web-first assertions, and used polling for DynamoDB records. In CI we have two retries, and Playwright marks a test that passes on retry as flaky, so it's visible, not hidden. If a test keeps flaking for a known reason, I tag it `@quarantine` with a Jira ticket. It runs in a separate non-blocking job until it's fixed. The AI failure analysis helped here too: Copilot or Claude read the error and trace and proposed a locator or wait fix, and I reviewed it."

### 5. How do you handle multiple windows or tabs?

"In Playwright, a new tab is a new `Page` in the same context. I start waiting for the `page` event before the click, so I don't miss it, then work with the new page object. In our portal, the merchant agreement and the receipt open in new tabs."

```ts
// pages/merchant/MerchantOnboardingPage.ts
async openAgreementPreview(): Promise<Page> {
  const popupPromise = this.page.context().waitForEvent('page');
  await this.page.getByRole('link', { name: 'View merchant agreement' }).click();
  const preview = await popupPromise;
  await preview.waitForLoadState('domcontentloaded');
  return preview;
}

// switching between them
const agreement = await onboarding.openAgreementPreview();
expect(merchantContext.pages()).toHaveLength(2);
await agreement.bringToFront();
await expect(agreement.getByRole('heading', { name: 'Merchant Agreement' })).toBeVisible();
await merchantPage.bringToFront();
await agreement.close();
```

"For a `window.open` popup from a specific page, I use `page.waitForEvent('popup')`, which we used for Print quote."

```ts
const popupPromise = this.page.waitForEvent('popup');
await this.page.getByRole('button', { name: 'Print quote' }).click();
const popup = await popupPromise;
await popup.waitForLoadState();
```

### 6. How do you handle popups and dialogs?

"There are two kinds. Native browser dialogs (alert, confirm, prompt) fire a `dialog` event. Playwright dismisses them automatically unless you handle them, so I register a handler before the action. Suspending a merchant uses a native confirm."

```ts
this.page.once('dialog', async (dialog) => {
  console.log(dialog.type(), dialog.message()); // 'confirm', 'Suspend merchant ...?'
  await dialog.accept();          // or dialog.dismiss(); for prompt: dialog.accept('text')
});
await this.page.getByRole('button', { name: 'Suspend merchant' }).click();
```

"In-app modals, like 'Confirm payment' or 'Discard changes?', are just HTML. I handle them as normal locators through a `ConfirmDialog` component."

```ts
await this.confirmDialog.expectTitle('Confirm payment');
await this.confirmDialog.confirm('Confirm and send code');
```

"For iframes, like the hosted card fields, I use `frameLocator`."

```ts
const frame = page.frameLocator('iframe[title="Secure card payment"]');
await frame.getByLabel('Card number').fill(card.cardNumber);
```

### 7. How do the API tests validate a transaction?

"Every transaction test checks five things. The HTTP status, using a helper that prints the body if it fails. The response schema with zod, which checks types, enums, dates and the masked card pattern. The business values, like merchant ID, transaction type, status, reference, and the amount compared in cents. The headers, including the correlation ID we use to find the request in CloudWatch. And the DynamoDB transaction record, which must match the API response. For points I also check points earned, redeemed and the balance. For tokens, I check the card number never appears in the payment call or in the database."

### 8. How do you verify data in DynamoDB?

"I wrote a `DynamoDbHelper` with the AWS SDK v3 Document Client. The main method is `waitForRecord`: it polls with a consistent read until the record exists and matches a condition, like status PAID, with a timeout. That handles records written asynchronously by Lambda without any fixed sleeps. In CI the runner gets AWS access through an OIDC role, so there are no stored keys."

```ts
const orderRecord = await dynamo.waitForRecord(env.aws.orderTable, { orderId }, (r) => r.status === OrderStatus.Paid);
expect(orderRecord).toMatchObject({ merchantId, paymentMethod: method.type, totalAmount: total });
```

### 9. How is BrowserStack integrated?

"Playwright connects to BrowserStack's CDP endpoint through `connectOptions.wsEndpoint`, with the capabilities in the URL: browser, OS, build name and project. I added BrowserStack projects for Chrome and Edge on Windows 11 that only register when `RUN_ON_BROWSERSTACK` is true, so normal runs don't use BrowserStack minutes. The nightly job runs the sanity suite there, with the build name set to the CI run number so all sessions are grouped. Credentials come from GitHub secrets, and network logs are off so payment data doesn't go to the vendor."

### 10. How are failures notified?

"After the run, a small script reads the Playwright JSON report, merged from all shards, and builds a summary: environment, passed, failed and flaky counts, duration, the failed test names and links to the run and report. It posts to Slack through an incoming webhook and sends an HTML email through SMTP. It only sends when something failed, and card numbers are masked."

### 11. How do you run against QA and DEV?

"`TEST_ENV` picks the environment. Locally it loads `.env.qa` or `.env.dev`; in CI, the GitHub Environment provides the same keys, with URLs as variables and credentials as secrets. The config is one typed object with separate Staff Portal and Merchant Portal URLs, API URLs and DynamoDB table names, so the tests never hard-code a URL."

### 12. Why Docker?

"So it runs the same everywhere. The image is the official Playwright image matched to our Playwright version, so browsers and OS libraries are fixed. CI jobs run in that container, and anyone can run `docker compose run --rm sanity` locally. With sharding, it cut execution time by about 50%."

### 13. What was the hardest problem?

"The payment and OTP journey. It crosses the UI, an iframe from the payment gateway, an in-app confirm, the OTP service and DynamoDB, all asynchronous. Early versions were flaky because of fixed waits and because the OTP record wasn't written yet when we tried to update it. I fixed it by waiting for the record before overwriting it and by checking the final state in DynamoDB with polling. After that it was stable enough to be in the sanity suite."

### 14. How did you use AI in this framework?

"I configured MCP servers so AI agents could access Playwright, our GitHub repo, the element locators and Jira. When a test failed in CI, Copilot agents and Claude reviewed the error, trace and logs and proposed a locator, wait or assertion fix. I reviewed every suggestion before merge, and when the failure was a real application bug I logged it in Jira instead. That fixed more than 50 failing scripts, saving about an hour per fix."

### 15. How do you decide what goes in sanity vs regression?

"Sanity is one check per critical function and runs in a few minutes: both portals load and the sessions work, the Payments API is healthy, DynamoDB is reachable, one card payment with OTP, one onboarding, one transaction of each kind. If sanity fails, the build goes back and we don't spend time on regression. Regression is everything else, including negative cases and edge cases."

---

## OOP concepts in this framework

### Encapsulation
Page objects keep locators `private` and expose only business methods. The test calls `onboarding.onboard(merchant)` and never touches the ABN field locator.

```ts
export class OtpPage extends BasePage {
  private readonly otpInput: Locator;       // hidden
  private readonly verifyButton: Locator;
  async enterOtp(otp: string): Promise<void> {  // exposed behaviour
    await this.otpInput.fill(otp);
    await this.verifyButton.click();
  }
}
```

`BaseApiClient` also hides the token cache (`private static tokenCache`) and header building; child clients only call `this.post(...)`.

### Abstraction
`BasePage` and `BaseApiClient` are `abstract` classes. `BasePage` defines *what* every page must provide (`path`, `waitForLoaded()`) without saying how. `open()` works for every page because it calls the abstract `waitForLoaded()`.

```ts
export abstract class BasePage {
  protected abstract readonly path: string;
  abstract waitForLoaded(): Promise<void>;
  async open(query = ''): Promise<this> {
    await this.page.goto(`${this.baseUrl}${this.path}${query}`);
    await this.waitForLoaded();
    return this;
  }
}
```

### Inheritance
`BasePage` -> `BaseLoginPage` -> `MerchantLoginPage` / `StaffLoginPage`. Both portals share the same login widget, so the login logic is written once in `BaseLoginPage`. Each child only gives its URL and its own landing check. API clients: `BaseApiClient` -> `PaymentsApiClient` / `MerchantApiClient`.

```ts
export class StaffLoginPage extends BaseLoginPage {
  constructor(page: Page) { super(page, getEnv().staffPortalUrl); }
  protected override async expectLanded(): Promise<void> {
    await expect(this.page).toHaveURL(/\/orders/);
  }
}
```

### Interface
`PaymentMethod` is the contract every payment option implements: `type`, `optionLabel`, `fill(page)`, `expectedConfirmationText()`, `describe()`. TypeScript interfaces are also used for config (`EnvConfig`), data (`MerchantData`, `OrderData`) and fixtures.

```ts
export interface PaymentMethod {
  readonly type: 'CARD' | 'ACCOUNT';
  readonly optionLabel: string;
  fill(page: Page): Promise<void>;
  expectedConfirmationText(): string;
  describe(): string;
}
export class CardPayment implements PaymentMethod { /* fills the card iframe */ }
export class AccountPayment implements PaymentMethod { /* fills account no. and BSB */ }
```

### Polymorphism
`PaymentPage.pay(method: PaymentMethod)` works for any implementation. At runtime, `method.fill()` runs the card version or the account version. The order-payment spec runs the same test body for Visa, Mastercard and Account just by passing a different object. Adding PayPal later would mean one new class, with no change to `PaymentPage` or the tests.

```ts
async pay(method: PaymentMethod): Promise<void> {
  await this.page.getByRole('radio', { name: method.optionLabel }).check();
  await method.fill(this.page);          // card or account behaviour
  await this.payButton.click();
  await this.confirmDialog.confirm('Confirm and send code');
}

for (const { id, name, build } of paymentMethods) {
  test(`${id} create order and pay by ${name} with OTP`, async ({ paymentPage }) => {
    await paymentPage.pay(build());     // CardPayment or AccountPayment
  });
}
```

Method overriding is also polymorphism: each page overrides `waitForLoaded()` and each login page overrides `expectLanded()`.

### Composition
Pages *have* components: `BasePage` holds a `Toast` and a `ConfirmDialog`; `MerchantSearchPage` holds a `DataTable` and `SideNav`. Reusable widgets aren't forced into the inheritance chain.

### One-line summary for the interviewer
"Encapsulation in page objects with private locators, abstraction in the abstract BasePage and BaseApiClient, inheritance from BasePage to BaseLoginPage to each portal's login page, an interface for PaymentMethod, and polymorphism when PaymentPage.pay() takes a card or an account object."

---

## POM questions

**What is POM?** "Each screen is a class with its locators and actions. Tests call methods like `merchantDetails.update(changes)` instead of finding elements, so a UI change is fixed in one place."

**Where do assertions go?** "Tests decide what to check. Page objects can have state checks like `expectStatus()` or `expectPaid()` so the same check isn't rewritten in every test."

**Page Factory?** "That's a Selenium idea. In Playwright, locators are lazy, so I just create them in the constructor. They're resolved when used, so there are no stale element problems."

## Numbers to remember

- About 80% automation coverage; about 65% less manual regression effort
- About 40% less duplicated script code from shared POs, fixtures and utils
- About 50% shorter execution with Docker + 4-way sharding
- 50+ failing scripts fixed with AI-assisted analysis, about 1 hour saved per fix
- Sanity runs in a few minutes; nightly at 6 AM AEST
