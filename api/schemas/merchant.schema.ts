import { z } from 'zod';
import { MerchantStatus } from '../../config/constants';

export const MerchantResponseSchema = z.object({
  merchantId: z.string().regex(/^MER-[A-Z0-9-]+$/),
  tradingName: z.string(),
  legalName: z.string(),
  abn: z.string().length(11),
  category: z.string(),
  status: z.enum(MerchantStatus),
  parentMerchantId: z.string().nullable().optional(),
  childMerchantIds: z.array(z.string()).default([]),
  contact: z.object({ name: z.string(), email: z.email(), phone: z.string() }),
  capabilities: z.object({ points: z.boolean(), tokenisation: z.boolean() }),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type MerchantResponse = z.infer<typeof MerchantResponseSchema>;
