/** Points merchant: purchases earn points; points can be redeemed against a purchase. */
import { test, expect } from '../../fixtures';
import { TransactionType } from '../../config/constants';
import { TransactionResponseSchema } from '../../api/schemas/transaction.schema';
import { expectSchema } from '../../utils/schemaValidator';
import { verifyAmount, verifyStatus } from '../../utils/apiAssertions';

const MEMBER_ID = 'LOY-QA-000123';
const POINTS_PER_DOLLAR = 1;

test.describe('Payments API - points merchant', { tag: ['@api', '@regression'] }, () => {
  test('API-PTS-001 in-store purchase earns points', { tag: '@sanity' }, async ({ paymentsApi, dynamo, env }) => {
    const before = ((await (await paymentsApi.getLoyaltyBalance(MEMBER_ID)).json()) as { pointsBalance: number }).pointsBalance;

    const res = await paymentsApi.pointsTransaction(TransactionType.InStore, 200, MEMBER_ID, 0, { storeId: 'STORE-001' });
    await verifyStatus(res, 201);
    const body = expectSchema(TransactionResponseSchema, await res.json());

    expect(body.loyalty).toMatchObject({ memberId: MEMBER_ID, pointsEarned: 200 * POINTS_PER_DOLLAR, pointsRedeemed: 0 });
    expect(body.loyalty?.pointsBalance).toBe(before + 200 * POINTS_PER_DOLLAR);

    const record = await dynamo.waitForRecord(env.aws.transactionTable, { transactionId: body.transactionId });
    expect(record).toMatchObject({ merchantId: env.merchants.points, loyaltyMemberId: MEMBER_ID, pointsEarned: 200 });
  });

  test('API-PTS-002 redeem points reduces the charged amount', async ({ paymentsApi }) => {
    const res = await paymentsApi.pointsTransaction(TransactionType.Pos, 80, MEMBER_ID, 1000, { terminalId: 'TERM-0002', storeId: 'STORE-001' });
    await verifyStatus(res, 201);
    const body = expectSchema(TransactionResponseSchema, await res.json());
    // 1000 points = $10 in the test merchant configuration
    verifyAmount(body.amount, 70);
    expect(body.loyalty?.pointsRedeemed).toBe(1000);
  });

  test('API-PTS-003 redeeming more points than the balance is rejected', async ({ paymentsApi }) => {
    const res = await paymentsApi.pointsTransaction(TransactionType.Direct, 50, MEMBER_ID, 99_999_999);
    await verifyStatus(res, 422);
    expect(await res.json()).toMatchObject({ errorCode: 'INSUFFICIENT_POINTS' });
  });

  test('API-PTS-004 standard merchant does not return loyalty block', async ({ paymentsApi, env }) => {
    const res = await paymentsApi.directPurchase(env.merchants.standard, 40);
    const body = expectSchema(TransactionResponseSchema, await res.json());
    expect(body.loyalty).toBeUndefined();
  });
});
