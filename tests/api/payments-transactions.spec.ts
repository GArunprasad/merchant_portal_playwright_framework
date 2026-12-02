/**
 * Payments API - transaction type matrix (In-store, Direct, POS) across the configured
 * test merchants. Each case checks: HTTP status, response schema, amount, status, and the
 * transaction record persisted in DynamoDB.
 */
import { test, expect } from '../../fixtures';
import { TransactionStatus, TransactionType } from '../../config/constants';
import { TransactionResponseSchema } from '../../api/schemas/transaction.schema';
import { expectSchema } from '../../utils/schemaValidator';
import { verifyAmount, verifyHeaders, verifyStatus } from '../../utils/apiAssertions';
import matrix from '../../test-data/transactions.json';

type MerchantKey = 'standard' | 'points' | 'token';

const standardCases = matrix.matrix.filter((c) => c.merchant === 'standard');

test.describe('Payments API - transaction types', { tag: ['@api', '@regression'] }, () => {
  for (const tc of standardCases) {
    const type = tc.type as TransactionType;
    // POS needs a terminal; in-store and direct don't send one
    const terminalId = type === TransactionType.Pos ? 'TERM-0001' : undefined;

    test(`${tc.id} ${tc.type} purchase of $${tc.amount} is approved`, async ({ paymentsApi, dynamo, env, data }) => {
      const merchantId = env.merchants[tc.merchant as MerchantKey];
      const payload = data.transaction(merchantId, type, tc.amount, { storeId: 'STORE-001', terminalId });

      const response = await paymentsApi.createTransaction(payload);
      await verifyStatus(response, 201);
      verifyHeaders(response);

      const body = expectSchema(TransactionResponseSchema, await response.json());
      expect(body).toMatchObject({
        merchantId,
        transactionType: tc.type,
        status: tc.expectedStatus,
        reference: payload.reference,
      });
      verifyAmount(body.amount, tc.amount);
      expect(body.authorisationCode).toBeDefined();

      const record = await dynamo.waitForRecord(env.aws.transactionTable, { transactionId: body.transactionId });
      expect(record).toMatchObject({ merchantId, transactionType: tc.type, status: tc.expectedStatus, reference: payload.reference });
      verifyAmount(Number(record.amount), tc.amount, 'DynamoDB amount');
    });
  }

  test('API-TXN-008 in-store purchase helper sends store details', { tag: '@sanity' }, async ({ paymentsApi, env }) => {
    const res = await paymentsApi.inStorePurchase(env.merchants.standard, 120, { storeId: 'STORE-042' });
    await verifyStatus(res, 201);
    const body = expectSchema(TransactionResponseSchema, await res.json());
    expect(body.storeId).toBe('STORE-042');
  });

  test('API-TXN-009 POS purchase without terminal ID is rejected', async ({ paymentsApi, env, data }) => {
    const res = await paymentsApi.createTransaction(data.transaction(env.merchants.standard, TransactionType.Pos, 25, { storeId: 'STORE-001' }));
    await verifyStatus(res, 400);
    expect(await res.json()).toMatchObject({ errorCode: 'TERMINAL_ID_REQUIRED' });
  });

  test('API-TXN-010 GET transaction returns the same data as create', async ({ paymentsApi, env }) => {
    const created = expectSchema(TransactionResponseSchema, await (await paymentsApi.directPurchase(env.merchants.standard, 75.25)).json());
    const res = await paymentsApi.getTransaction(created.transactionId);
    await verifyStatus(res, 200);
    expect(expectSchema(TransactionResponseSchema, await res.json())).toEqual(created);
  });

  test('API-TXN-011 full refund of a direct purchase', async ({ paymentsApi, dynamo, env }) => {
    const txn = expectSchema(TransactionResponseSchema, await (await paymentsApi.directPurchase(env.merchants.standard, 60)).json());
    const res = await paymentsApi.refund(txn.transactionId, 60);
    await verifyStatus(res, 201);
    const record = await dynamo.waitForRecord(env.aws.transactionTable, { transactionId: txn.transactionId }, (r) => r.refundedAmount === 60);
    expect(record.status).toBe(TransactionStatus.Approved);
  });
});
