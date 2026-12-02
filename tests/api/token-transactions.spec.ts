/** Token merchant: card is tokenised once, then charged using the token (no PAN in payment call). */
import { test, expect } from '../../fixtures';
import { TransactionType } from '../../config/constants';
import { TokenResponseSchema, TransactionResponseSchema } from '../../api/schemas/transaction.schema';
import { expectSchema } from '../../utils/schemaValidator';
import { verifyAmount, verifyStatus } from '../../utils/apiAssertions';

test.describe('Payments API - token merchant', { tag: ['@api', '@regression'] }, () => {
  test('API-TOK-001 tokenise card then pay with token', { tag: '@sanity' }, async ({ paymentsApi, dynamo, env, data }) => {
    const card = data.card('visaApproved');
    const tokenRes = await paymentsApi.tokeniseCard(card);
    await verifyStatus(tokenRes, 201);
    const token = expectSchema(TokenResponseSchema, await tokenRes.json());
    expect(token.maskedPan).toBe('411111******1111');

    const res = await paymentsApi.tokenTransaction(TransactionType.Direct, 349, token.paymentToken);
    await verifyStatus(res, 201);
    const body = expectSchema(TransactionResponseSchema, await res.json());
    verifyAmount(body.amount, 349);
    expect(body.token).toMatchObject({ maskedPan: token.maskedPan, tokenStatus: 'ACTIVE' });

    const record = await dynamo.waitForRecord(env.aws.transactionTable, { transactionId: body.transactionId });
    expect(record.paymentToken).toBe(token.paymentToken);
    expect(JSON.stringify(record)).not.toContain(card.cardNumber);
  });

  test('API-TOK-002 same token can be reused for a POS transaction', async ({ paymentsApi, data }) => {
    const token = expectSchema(TokenResponseSchema, await (await paymentsApi.tokeniseCard(data.card('mastercardApproved'))).json());
    for (const amount of [19.95, 42]) {
      const res = await paymentsApi.tokenTransaction(TransactionType.Pos, amount, token.paymentToken, { terminalId: 'TERM-0003', storeId: 'STORE-001' });
      await verifyStatus(res, 201);
    }
  });

  test('API-TOK-003 invalid token is declined', async ({ paymentsApi }) => {
    const res = await paymentsApi.tokenTransaction(TransactionType.Direct, 10, 'tok_invalid_0000000000');
    await verifyStatus(res, 422);
    expect(await res.json()).toMatchObject({ errorCode: 'INVALID_TOKEN' });
  });

  test('API-TOK-004 token issued for token merchant cannot be used by another merchant', async ({ paymentsApi, env, data }) => {
    const token = expectSchema(TokenResponseSchema, await (await paymentsApi.tokeniseCard(data.card())).json());
    const res = await paymentsApi.createTransaction(data.transaction(env.merchants.standard, TransactionType.Direct, 10, { paymentToken: token.paymentToken }));
    await verifyStatus(res, 403);
  });
});
