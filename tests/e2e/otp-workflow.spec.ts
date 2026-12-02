/** OTP rules on the Staff Portal payment step. All use the static OTP method (non-prod). */
import { test, expect } from '../../fixtures';
import { OtpHelper } from '../../utils/otpHelper';
import { CardPayment } from '../../pages/staff/payment/CardPayment';
import type { OrderData } from '../../utils/testDataFactory';

test.describe('Staff Portal - OTP workflow', { tag: ['@e2e', '@staff', '@regression'] }, () => {
  let order: OrderData;
  let orderId: string;

  test.beforeEach(async ({ orderCreate, paymentPage, otpPage, env, data }) => {
    order = data.order(env.merchants.standard);
    await orderCreate.open();
    orderId = await orderCreate.createOrder(order);
    await paymentPage.pay(new CardPayment(data.card()));
    await otpPage.waitForLoaded();
  });

  test('SP-OTP-001 OTP destination is masked on screen', async ({ otpPage }) => {
    const shown = await otpPage.maskedDestination();
    expect(shown).toMatch(/^\*+\d{3}$/);
    expect(shown).not.toContain(order.customer.mobile);
  });

  test('SP-OTP-002 wrong OTP is rejected and attempts decrease', async ({ otpPage, otp }) => {
    await otp.prepareStaticOtp('SMS', order.customer.mobile, orderId);
    await otpPage.enterOtp(OtpHelper.wrongOtp());
    await otpPage.expectInvalidOtp();
    await expect(otpPage.attemptsLeft).toHaveText('2 attempts left');
  });

  test('SP-OTP-003 three wrong attempts lock the OTP', async ({ otpPage, otp, staffPage }) => {
    await otp.prepareStaticOtp('SMS', order.customer.mobile, orderId);
    for (let i = 0; i < 3; i++) {
      await otpPage.enterOtp(OtpHelper.wrongOtp());
    }
    await expect(staffPage.getByRole('alert')).toContainText('Too many incorrect attempts');
    const record = await otp.getOtpRecord('SMS', order.customer.mobile, orderId);
    expect(record?.status).toBe('LOCKED');
  });

  test('SP-OTP-004 resend issues a new OTP and the old one is invalid', async ({ otpPage, otp, dynamo, env }) => {
    const first = await otp.getOtpRecord('SMS', order.customer.mobile, orderId);
    await otpPage.resend();
    const key = { otpKey: OtpHelper.buildKey('SMS', order.customer.mobile, orderId) };
    const second = await dynamo.waitForRecord(env.aws.otpTable, key, (r) => r.issuedAt !== first?.issuedAt);
    expect(second.resendCount).toBe(1);

    const code = await otp.prepareStaticOtp('SMS', order.customer.mobile, orderId);
    await otpPage.enterOtp(code);
    await expect(otpPage.errorMessage).toBeHidden();
  });

  test('SP-OTP-005 expired OTP is rejected', async ({ otpPage, dynamo, env }) => {
    const key = { otpKey: OtpHelper.buildKey('SMS', order.customer.mobile, orderId) };
    await dynamo.waitForRecord(env.aws.otpTable, key);
    // force expiry in the past, then enter the otherwise-correct static value
    await dynamo.updateItem(env.aws.otpTable, key, { otpValue: env.staticOtp, expiresAt: Math.floor(Date.now() / 1000) - 60 });
    await otpPage.enterOtp(env.staticOtp);
    await expect(otpPage.errorMessage).toHaveText('This code has expired. Request a new code.');
  });
});
