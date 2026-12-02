/**
 * Quick sanity: one check per critical function so a broken deployment is caught fast.
 * Runs on every PR and before the nightly regression. Deeper cases live in ui/, e2e/ and api/.
 */
import { test, expect } from '../../fixtures';
import { CardPayment } from '../../pages/staff/payment/CardPayment';

test.describe('Sanity - critical functions', { tag: ['@sanity'] }, () => {
  test('SAN-001 Merchant Portal is up and session is valid', async ({ merchantSearch }) => {
    await merchantSearch.open();
    await expect(merchantSearch.results.row(/MER-/).first()).toBeVisible();
  });

  test('SAN-002 Staff Portal is up and order form loads', async ({ orderCreate }) => {
    await orderCreate.open();
    await expect(orderCreate.orderTotal).toBeVisible();
  });

  test('SAN-003 Payments API health and auth', async ({ request, env }) => {
    const res = await request.get(`${env.paymentsApiUrl}/health`);
    expect(res.status()).toBe(200);
    expect(await res.json()).toMatchObject({ status: 'UP' });
  });

  test('SAN-004 DynamoDB reachable from the runner', async ({ dynamo, env }) => {
    // a known seed merchant must exist in every environment
    const seed = await dynamo.getItem(env.aws.merchantTable, { merchantId: env.merchants.standard });
    expect(seed?.status).toBe('ACTIVE');
  });

  test('SAN-005 card payment with OTP completes', async ({ orderCreate, paymentPage, otpPage, confirmation, otp, env, data }) => {
    const order = data.order(env.merchants.standard);
    const method = new CardPayment(data.card());
    await orderCreate.open();
    const orderId = await orderCreate.createOrder(order);
    await paymentPage.pay(method);
    await otpPage.waitForLoaded();
    await otpPage.enterOtp(await otp.prepareStaticOtp('SMS', order.customer.mobile, orderId));
    await confirmation.expectPaid(orderId, method);
  });
});
