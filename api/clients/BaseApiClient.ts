/**
 * Base class for every API client (abstraction + inheritance).
 * Handles OAuth client-credentials token caching, common headers, correlation IDs and
 * request/response logging with masking. Child clients only describe endpoints.
 */
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { randomUUID } from 'crypto';
import { getEnv } from '../../config/environments';
import { Timeouts } from '../../config/timeouts';
import { createLogger, type Logger } from '../../utils/logger';
import { withRetry } from '../../utils/waitUtils';

interface TokenCache {
  accessToken: string;
  expiresAt: number;
}

export interface RequestOptions {
  data?: unknown;
  params?: Record<string, string | number | boolean>;
  headers?: Record<string, string>;
  /** Send without the bearer token, for negative auth tests. */
  unauthenticated?: boolean;
}

export abstract class BaseApiClient {
  private static tokenCache: TokenCache | undefined;
  protected readonly log: Logger;

  protected constructor(
    protected readonly request: APIRequestContext,
    protected readonly baseUrl: string,
  ) {
    this.log = createLogger(this.constructor.name);
  }

  /** Token is shared by all clients in a worker and refreshed 60s before expiry. */
  protected async getAccessToken(): Promise<string> {
    const cache = BaseApiClient.tokenCache;
    if (cache && cache.expiresAt - 60_000 > Date.now()) return cache.accessToken;

    const { api, paymentsApiUrl } = getEnv();
    const response = await withRetry(
      async () => {
        const res = await this.request.post(`${paymentsApiUrl}${api.tokenPath}`, {
          form: { grant_type: 'client_credentials', client_id: api.clientId, client_secret: api.clientSecret },
          timeout: Timeouts.apiRequest,
        });
        if (res.status() >= 500) throw new Error(`Token endpoint ${res.status()}`);
        return res;
      },
      { retries: 2, delayMs: 1000 },
    );
    if (!response.ok()) throw new Error(`Unable to get access token: ${response.status()}`);
    const body = (await response.json()) as { access_token: string; expires_in: number };
    BaseApiClient.tokenCache = { accessToken: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
    return body.access_token;
  }

  private async headers(opts: RequestOptions): Promise<Record<string, string>> {
    const base: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Correlation-Id': randomUUID(),
      'X-Test-Run': process.env.RUN_ID ?? 'local',
      ...opts.headers,
    };
    if (!opts.unauthenticated) base.Authorization = `Bearer ${await this.getAccessToken()}`;
    return base;
  }

  protected async send(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, opts: RequestOptions = {}): Promise<APIResponse> {
    const url = `${this.baseUrl}${path}`;
    const headers = await this.headers(opts);
    this.log.info(`${method} ${path}`, { correlationId: headers['X-Correlation-Id'], body: opts.data });
    const response = await this.request.fetch(url, {
      method,
      headers,
      data: opts.data,
      params: opts.params,
      timeout: Timeouts.apiRequest,
    });
    this.log.info(`${method} ${path} -> ${response.status()}`);
    return response;
  }

  protected get(path: string, opts?: RequestOptions): Promise<APIResponse> {
    return this.send('GET', path, opts);
  }
  protected post(path: string, opts?: RequestOptions): Promise<APIResponse> {
    return this.send('POST', path, opts);
  }
  protected put(path: string, opts?: RequestOptions): Promise<APIResponse> {
    return this.send('PUT', path, opts);
  }
  protected patch(path: string, opts?: RequestOptions): Promise<APIResponse> {
    return this.send('PATCH', path, opts);
  }
  protected delete(path: string, opts?: RequestOptions): Promise<APIResponse> {
    return this.send('DELETE', path, opts);
  }
}
