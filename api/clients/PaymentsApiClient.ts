/**
 * Payments API client. We can't transact on real merchants, so test merchants are configured
 * per capability (standard / points / token) and transactions are driven straight through the API.
 */
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { getEnv } from '../../config/environments';
import { TransactionType } from '../../config/constants';
import type { TransactionRequest, CardDetails } from '../../utils/testDataFactory';
import { TestDataFactory } from '../../utils/testDataFactory';
import { BaseApiClient, type RequestOptions } from './BaseApiClient';

export interface InStoreOptions {
  storeId: string;
  cardNumber?: string;
}

export interface PosOptions {
  terminalId: string;
  storeId: string;
}

export class PaymentsApiClient extends BaseApiClient {
  private static readonly TXN_PATH = '/v1/transactions';

  constructor(request: APIRequestContext, baseUrl: string = getEnv().paymentsApiUrl) {
    super(request, baseUrl);
  }

  /** Generic entry point; the typed helpers below build the correct payload per type. */
  createTransaction(payload: TransactionRequest, opts: Omit<RequestOptions, 'data'> = {}): Promise<APIResponse> {
    return this.post(PaymentsApiClient.TXN_PATH, { ...opts, data: payload });
  }

  /** Customer pays at the merchant's physical store (staff-assisted, card present). */
  inStorePurchase(merchantId: string, amount: number, { storeId }: InStoreOptions): Promise<APIResponse> {
    return this.createTransaction(TestDataFactory.transaction(merchantId, TransactionType.InStore, amount, { storeId }));
  }

  /** Online / card-not-present purchase initiated directly by the merchant system. */
  directPurchase(merchantId: string, amount: number, extra: Partial<TransactionRequest> = {}): Promise<APIResponse> {
    return this.createTransaction(TestDataFactory.transaction(merchantId, TransactionType.Direct, amount, extra));
  }

  /** Purchase from a POS terminal; terminal and store IDs are mandatory. */
  posPurchase(merchantId: string, amount: number, { terminalId, storeId }: PosOptions): Promise<APIResponse> {
    return this.createTransaction(TestDataFactory.transaction(merchantId, TransactionType.Pos, amount, { terminalId, storeId }));
  }

  /** Points merchant: earn on purchase, optionally redeem points against the amount. */
  pointsTransaction(type: TransactionType, amount: number, memberId: string, pointsToRedeem = 0, extra: Partial<TransactionRequest> = {}): Promise<APIResponse> {
    const merchantId = getEnv().merchants.points;
    return this.createTransaction(
      TestDataFactory.transaction(merchantId, type, amount, { loyalty: { memberId, pointsToRedeem }, ...extra }),
    );
  }

  /** Token merchant: card is tokenised first, then the token is charged (no PAN in the payment call). */
  tokeniseCard(card: CardDetails): Promise<APIResponse> {
    return this.post('/v1/tokens', { data: { merchantId: getEnv().merchants.token, card } });
  }

  tokenTransaction(type: TransactionType, amount: number, paymentToken: string, extra: Partial<TransactionRequest> = {}): Promise<APIResponse> {
    const merchantId = getEnv().merchants.token;
    return this.createTransaction(TestDataFactory.transaction(merchantId, type, amount, { paymentToken, ...extra }));
  }

  getTransaction(transactionId: string): Promise<APIResponse> {
    return this.get(`${PaymentsApiClient.TXN_PATH}/${transactionId}`);
  }

  refund(transactionId: string, amount: number): Promise<APIResponse> {
    return this.post(`${PaymentsApiClient.TXN_PATH}/${transactionId}/refunds`, { data: { amount } });
  }

  getLoyaltyBalance(memberId: string): Promise<APIResponse> {
    return this.get(`/v1/loyalty/members/${memberId}/balance`);
  }
}
