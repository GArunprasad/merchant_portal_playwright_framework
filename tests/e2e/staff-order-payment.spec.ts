/**
 * Staff Portal order journey: create order -> pay by Card or Account -> OTP -> confirmation,
 * then verify the order and transaction records in DynamoDB.
 * The same test body runs for both payment methods (polymorphism via PaymentMethod).
 */
import { test, expect } from '../../fixtures';
import { OrderStatus, TransactionStatus } from '../../config/constants';
import { CardPayment } from '../../pages/staff/payment/CardPayment';
import { AccountPayment } from '../../pages/staff/payment/AccountPayment';
import type { PaymentMethod } from '../../pages/staff/payment/PaymentMethod';
import { TestDataFactory } from '../../utils/testDataFactory';

const paymentMethods: { id: string; name: string; build: () => PaymentMethod }[] = [
  { id: 'SP-E2E-001', name: 'Card', build: () => new CardPayment(TestDataFactory.card('visaApproved')) },
  { id: 'SP-E2E-002', name: 'Account', build: () => new AccountPayment(TestDataFactory.account()) },
  { id: 'SP-E2E-003', name: 'Mastercard', build: () => new CardPayment(TestDataFactory.card('mastercardApproved')) },
];

test.describe('Staff Portal - order and payment journey', { tag: ['@e2e', '@staff', '@regression'] }, () => {
  for (const { id, name, build } of paymentMethods) {
    test(`${id} create order and pay by ${name} with OTP`, async ({ orderCreate, paymentPage, otpPage, confirmation, otp, dynamo, env, data }) => {
      const method = build();
      const order = data.order(env.merchants.standard);
      const total = data.orderTotal(order);

      await orderCreate.open();
      const orderId = await orderCreate.createOrder(order);

      await test.step('pay with selected method', async () => {
        await paymentPage.expectAmountDue(total);
        await paymentPage.pay(method);
      });

      await test.step('verify OTP using static OTP in DynamoDB', async () => {
        await otpPage.waitForLoaded();
        const code = await otp.prepareStaticOtp('SMS', order.customer.mobile, orderId);
        await otpPage.enterOtp(code);
      });

      const receipt = await confirmation.expectPaid(orderId, method);
      expect(receipt).toMatch(/^RCP-\d+/);

      await test.step('backend: order and transaction records', async () => {
        const orderRecord = await dynamo.waitForRecord(env.aws.orderTable, { orderId }, (r) => r.status === OrderStatus.Paid);
        expect(orderRecord).toMatchObject({ merchantId: order.merchantId, paymentMethod: method.type, totalAmount: total });

        const txn = await dynamo.waitForRecord(env.aws.transactionTable, { transactionId: String(orderRecord.transactionId) });
        expect(txn).toMatchObject({ orderId, amount: total, status: TransactionStatus.Approved });
        expect(JSON.stringify(txn)).not.toMatch(/\b\d{16}\b/); // PAN must never be stored in clear
      });
    });
  }

  test('SP-E2E-004 declined card shows an error and order stays unpaid', async ({ orderCreate, paymentPage, otpPage, otp, dynamo, env, data, staffPage }) => {
    const order = data.order(env.merchants.standard);
    await orderCreate.open();
    const orderId = await orderCreate.createOrder(order);
    await paymentPage.pay(new CardPayment(data.card('visaDeclined')));
    await otpPage.waitForLoaded();
    await otpPage.enterOtp(await otp.prepareStaticOtp('SMS', order.customer.mobile, orderId));

    await expect(staffPage.getByRole('alert')).toContainText('Payment declined');
    const record = await dynamo.getItem(env.aws.orderTable, { orderId });
    expect(record?.status).toBe(OrderStatus.Failed);
  });

  test('SP-E2E-005 receipt opens in a new tab with the right order', async ({ orderCreate, paymentPage, otpPage, confirmation, otp, env, data }) => {
    const order = data.order(env.merchants.standard);
    const method = new CardPayment(data.card());
    await orderCreate.open();
    const orderId = await orderCreate.createOrder(order);
    await paymentPage.pay(method);
    await otpPage.waitForLoaded();
    await otpPage.enterOtp(await otp.prepareStaticOtp('SMS', order.customer.mobile, orderId));
    await confirmation.expectPaid(orderId, method);

    const receiptTab = await confirmation.openReceiptInNewTab();
    await expect(receiptTab.getByTestId('receipt-order-id')).toHaveText(orderId);
    await receiptTab.close();
  });
});
