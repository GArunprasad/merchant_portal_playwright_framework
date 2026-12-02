import { z } from 'zod';
import { TransactionStatus, TransactionType } from '../../config/constants';

export const TransactionResponseSchema = z.object({
  transactionId: z.string().min(1),
  merchantId: z.string(),
  transactionType: z.enum(TransactionType),
  status: z.enum(TransactionStatus),
  amount: z.number().nonnegative(),
  currency: z.literal('AUD'),
  reference: z.string(),
  authorisationCode: z.string().regex(/^[A-Z0-9]{6}$/).optional(),
  createdAt: z.iso.datetime(),
  terminalId: z.string().optional(),
  storeId: z.string().optional(),
  loyalty: z
    .object({
      memberId: z.string(),
      pointsEarned: z.number().int().nonnegative(),
      pointsRedeemed: z.number().int().nonnegative(),
      pointsBalance: z.number().int().nonnegative(),
    })
    .optional(),
  token: z
    .object({
      tokenRef: z.string(),
      maskedPan: z.string().regex(/^\d{6}\*+\d{4}$/),
      tokenStatus: z.enum(['ACTIVE', 'SUSPENDED', 'DELETED']),
    })
    .optional(),
});
export type TransactionResponse = z.infer<typeof TransactionResponseSchema>;

export const ErrorResponseSchema = z.object({
  errorCode: z.string(),
  message: z.string(),
  correlationId: z.string(),
});
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;

export const TokenResponseSchema = z.object({
  paymentToken: z.string().min(16),
  maskedPan: z.string().regex(/^\d{6}\*+\d{4}$/),
  expiresAt: z.iso.datetime(),
});
export type TokenResponse = z.infer<typeof TokenResponseSchema>;

export const RefundResponseSchema = z.object({
  refundId: z.string(),
  originalTransactionId: z.string(),
  amount: z.number().positive(),
  status: z.enum(TransactionStatus),
});
export type RefundResponse = z.infer<typeof RefundResponseSchema>;
