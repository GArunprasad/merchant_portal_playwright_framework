# OTP Handling - Static OTP Method

## Problem

In the Staff Portal, after the payment is confirmed the customer receives a 6-digit OTP by SMS and staff enter it to complete payment. Automation can't read a phone's SMS reliably, and SMS gateways in QA are slow and sometimes disabled.

## Approach

The OTP service stores each OTP in a DynamoDB table (`<env>-otp-store`) keyed by `SMS#<mobile>#<orderId>`, with value, attempts, status and a TTL. In QA/DEV the test:

1. Triggers the OTP normally (Pay -> Confirm and send code), so the real OTP record is created.
2. Waits for that record to exist (`waitForRecord`).
3. **Overwrites** `otpValue` with a known static value (from `STATIC_OTP` secret), resets `attempts` to 0, sets status `ISSUED` and a fresh `expiresAt`.
4. Types the static value in the Verify screen.
5. Asserts payment success and, for negative cases, the record status (`LOCKED`) or error messages.

```ts
// utils/dynamoDbHelper.ts
async setStaticOtp({ otpKey, otp = getEnv().staticOtp, ttlMinutes = 5 }: StaticOtpParams): Promise<string> {
  assertNonProd();                                    // hard stop outside QA/DEV
  const table = getEnv().aws.otpTable;
  await this.waitForRecord(table, { otpKey });       // app must have generated an OTP
  await this.updateItem(table, { otpKey }, {
    otpValue: otp, attempts: 0, status: 'ISSUED', updatedBy: 'automation',
    expiresAt: DateUtils.epochSeconds(DateUtils.addMinutes(ttlMinutes)),
  });
  return otp;
}

// in the test
await otpPage.waitForLoaded();
const code = await otp.prepareStaticOtp('SMS', order.customer.mobile, orderId);
await otpPage.enterOtp(code);
```

## Why this instead of other options

| Option | Problem |
|---|---|
| Read SMS from a real device / SMS service | Slow, costs money, flaky, needs extra integration |
| Dev "bypass" flag in the app | Changes the code under test; risky if it reaches prod |
| Mock the OTP service | Skips the real OTP logic (attempts, expiry, lockout) |
| **Static OTP in DynamoDB** | Real flow still runs (generation, verification, attempts, expiry). Only the value is controlled |

## Negative scenarios this enables

- Wrong code (use `OtpHelper.wrongOtp()`, guaranteed different from the static OTP) -> attempts decrease.
- 3 wrong codes -> status `LOCKED`.
- Resend -> new `issuedAt`, `resendCount` increments; static OTP applied to the new record.
- Expiry -> set `expiresAt` in the past and confirm the "expired" message.

## Security note

- **Only in non-prod.** `assertNonProd()` checks every configured URL matches `-qa.` or `-dev.` and throws otherwise. It runs in global setup and again inside `setStaticOtp`.
- The automation IAM role has write access only to the QA/DEV OTP table, not production accounts.
- The static value is a GitHub secret (`STATIC_OTP`), not committed; `.env.*.example` files hold dummy values.
- OTP values are masked as `****` by the logger and never sent in Slack/email notifications.
- Records written by automation carry `updatedBy: 'automation'` for audit, and have a short TTL.
- The OTP test cases themselves (lockout, expiry, resend) prove the production OTP rules still work, because only the value is replaced.
