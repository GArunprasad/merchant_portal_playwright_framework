/**
 * Merchant API client - used for test setup (create a parent before a child test),
 * for fast verification after UI actions, and for cleanup.
 */
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { getEnv } from '../../config/environments';
import { MerchantStatus } from '../../config/constants';
import type { MerchantData } from '../../utils/testDataFactory';
import { BaseApiClient } from './BaseApiClient';

export class MerchantApiClient extends BaseApiClient {
  constructor(request: APIRequestContext, baseUrl: string = getEnv().merchantApiUrl) {
    super(request, baseUrl);
  }

  createMerchant(data: MerchantData): Promise<APIResponse> {
    return this.post('/v1/merchants', { data });
  }

  getMerchant(merchantId: string): Promise<APIResponse> {
    return this.get(`/v1/merchants/${merchantId}`);
  }

  updateMerchant(merchantId: string, changes: Partial<MerchantData>): Promise<APIResponse> {
    return this.patch(`/v1/merchants/${merchantId}`, { data: changes });
  }

  setStatus(merchantId: string, status: MerchantStatus): Promise<APIResponse> {
    return this.put(`/v1/merchants/${merchantId}/status`, { data: { status } });
  }

  linkChild(parentId: string, childId: string): Promise<APIResponse> {
    return this.post(`/v1/merchants/${parentId}/children`, { data: { childMerchantId: childId } });
  }

  getChildren(parentId: string): Promise<APIResponse> {
    return this.get(`/v1/merchants/${parentId}/children`);
  }

  /** Soft delete; only allowed for merchants created by automation (tagged with RUN_ID). */
  deleteTestMerchant(merchantId: string): Promise<APIResponse> {
    return this.delete(`/v1/merchants/${merchantId}`, { headers: { 'X-Automation-Cleanup': 'true' } });
  }
}
