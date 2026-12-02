/**
 * Builds unique, self-describing test data per run so parallel workers and repeated
 * runs never collide. Every record carries the RUN_ID, which also makes cleanup easy.
 */
import { randomUUID } from 'crypto';
import { DateUtils } from './dateUtils';
import { TransactionType } from '../config/constants';
import merchantTemplates from '../test-data/merchants.json';
import cardData from '../test-data/cards.json';
import orderItems from '../test-data/staff-orders.json';

export const RUN_ID: string = process.env.RUN_ID ?? `${DateUtils.stamp()}-${randomUUID().slice(0, 6)}`;

export type MerchantCategory = 'RETAIL' | 'ELECTRONICS' | 'FURNITURE' | 'TRAVEL';

export interface MerchantAddress {
  line1: string;
  suburb: string;
  state: string;
  postcode: string;
  country: string;
}

export interface MerchantData {
  tradingName: string;
  legalName: string;
  abn: string;
  category: MerchantCategory;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  address: MerchantAddress;
  settlementBsb: string;
  settlementAccount: string;
  parentMerchantId?: string;
}

export interface CustomerData {
  firstName: string;
  lastName: string;
  email: string;
  mobile: string;
  dateOfBirth: string;
}

export interface OrderData {
  merchantId: string;
  customer: CustomerData;
  items: { sku: string; description: string; quantity: number; unitPrice: number }[];
  reference: string;
}

export interface CardDetails {
  cardNumber: string;
  expiry: string;
  cvv: string;
  nameOnCard: string;
}

export interface AccountDetails {
  accountNumber: string;
  bsb: string;
  accountName: string;
}

export interface TransactionRequest {
  merchantId: string;
  transactionType: TransactionType;
  amount: number;
  currency: 'AUD';
  reference: string;
  terminalId?: string;
  storeId?: string;
  paymentToken?: string;
  loyalty?: { memberId: string; pointsToRedeem: number };
}

let counter = 0;
const next = (): number => ++counter;
const digits = (n: number): string => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');

export const TestDataFactory = {
  uniqueId(prefix: string): string {
    return `${prefix}-${RUN_ID}-${process.env.TEST_WORKER_INDEX ?? 0}-${next()}`;
  },

  merchant(overrides: Partial<MerchantData> = {}): MerchantData {
    const template = merchantTemplates.newMerchant;
    const id = this.uniqueId('AUTO');
    return {
      ...template,
      category: template.category as MerchantCategory,
      tradingName: `${template.tradingName} ${id}`,
      legalName: `${template.legalName} ${id} Pty Ltd`,
      abn: digits(11),
      contactEmail: `merchant.${id.toLowerCase()}@example.com`,
      contactPhone: `04${digits(8)}`,
      settlementAccount: digits(8),
      ...overrides,
    };
  },

  childMerchant(parentMerchantId: string, overrides: Partial<MerchantData> = {}): MerchantData {
    return this.merchant({ ...merchantTemplates.childStore, parentMerchantId, ...overrides });
  },

  customer(overrides: Partial<CustomerData> = {}): CustomerData {
    const id = this.uniqueId('CUST').toLowerCase();
    return {
      firstName: 'Auto',
      lastName: `Tester${next()}`,
      email: `customer.${id}@example.com`,
      mobile: `04${digits(8)}`,
      dateOfBirth: '1990-05-15',
      ...overrides,
    };
  },

  order(merchantId: string, overrides: Partial<OrderData> = {}): OrderData {
    return {
      merchantId,
      customer: this.customer(),
      items: orderItems.defaultItems,
      reference: this.uniqueId('ORD'),
      ...overrides,
    };
  },

  /** Test cards come from the gateway's sandbox list; never real PANs. */
  card(kind: keyof typeof cardData = 'visaApproved'): CardDetails {
    return { ...cardData[kind], expiry: DateUtils.cardExpiry() };
  },

  account(): AccountDetails {
    return { accountNumber: `4${digits(9)}`, bsb: '000-000', accountName: 'Auto Test Account' };
  },

  transaction(merchantId: string, transactionType: TransactionType, amount: number, extra: Partial<TransactionRequest> = {}): TransactionRequest {
    return { merchantId, transactionType, amount, currency: 'AUD', reference: this.uniqueId('TXN'), ...extra };
  },

  orderTotal(order: OrderData): number {
    return Number(order.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0).toFixed(2));
  },
};
