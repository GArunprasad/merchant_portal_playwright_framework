/**
 * Cross-portal E2E: a merchant onboarded and approved in Merchant Portal can immediately be
 * used by staff to create and pay an order in Staff Portal. Two isolated browser sessions.
 */
import { test, expect } from '../../fixtures';
import { MerchantStatus, OrderStatus } from '../../config/constants';
import { AccountPayment } from '../../pages/staff/payment/AccountPayment';

test('E2E-001 onboard merchant, approve, then take a paid order against it', { tag: ['@e2e', '@regression'] }, async ({ merchantSearch, onboarding, merchantApi, orderCreate, paymentPage, otpPage, confirmation, otp, dynamo, env, data }) => {
  const merchantId = await test.step('Merchant Portal: onboard', async () => {
    await merchantSearch.open();
    await merchantSearch.startOnboarding();
    return onboarding.onboard(data.merchant());
  });

  await test.step('approve merchant (back-office API)', async () => {
    expect((await merchantApi.setStatus(merchantId, MerchantStatus.Active)).ok()).toBeTruthy();
    await dynamo.waitForRecord(env.aws.merchantTable, { merchantId }, (r) => r.status === MerchantStatus.Active);
  });

  const method = new AccountPayment(data.account());
  const order = data.order(merchantId);

  const orderId = await test.step('Staff Portal: create order and pay', async () => {
    await orderCreate.open();
    const id = await orderCreate.createOrder(order);
    await paymentPage.pay(method);
    await otpPage.waitForLoaded();
    await otpPage.enterOtp(await otp.prepareStaticOtp('SMS', order.customer.mobile, id));
    return id;
  });

  await confirmation.expectPaid(orderId, method);
  const record = await dynamo.waitForRecord(env.aws.orderTable, { orderId }, (r) => r.status === OrderStatus.Paid);
  expect(record.merchantId).toBe(merchantId);

  await merchantApi.deleteTestMerchant(merchantId);
});
