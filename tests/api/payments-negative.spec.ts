import { test, expect } from '../../fixtures';
import { TransactionType } from '../../config/constants';
import { ErrorResponseSchema } from '../../api/schemas/transaction.schema';
import { expectSchema } from '../../utils/schemaValidator';
import { verifyStatus } from '../../utils/apiAssertions';
import matrix from '../../test-data/transactions.json';

test.describe('Payments API - negative and security', { tag: ['@api', '@regression'] }, () => {
  for (const tc of matrix.negative) {
    test(`${tc.id} ${tc.case} returns ${tc.expectedHttp}`, async ({ paymentsApi, env, data }) => {
      const merchantId = tc.merchantId ?? env.merchants.standard;
      const res = await paymentsApi.createTransaction(data.transaction(merchantId, TransactionType.Direct, tc.amount));
      await verifyStatus(res, tc.expectedHttp);
      const body = expectSchema(ErrorResponseSchema, await res.json());
      expect(body.errorCode).toBe(tc.errorCode);
    });
  }

  test('API-SEC-001 request without token returns 401', { tag: '@sanity' }, async ({ paymentsApi, env, data }) => {
    const res = await paymentsApi.createTransaction(data.transaction(env.merchants.standard, TransactionType.Direct, 10), { unauthenticated: true });
    await verifyStatus(res, 401);
  });

  test('API-SEC-002 duplicate reference is idempotent (no double charge)', async ({ paymentsApi, env, data }) => {
    const payload = data.transaction(env.merchants.standard, TransactionType.Direct, 33);
    const first = (await (await paymentsApi.createTransaction(payload)).json()) as { transactionId: string };
    const second = await paymentsApi.createTransaction(payload);
    // API returns 409 with the original transaction ID, never a second charge
    expect(second.status()).toBe(409);
    expect(await second.json()).toMatchObject({ errorCode: 'DUPLICATE_REFERENCE', transactionId: first.transactionId });
  });
});
