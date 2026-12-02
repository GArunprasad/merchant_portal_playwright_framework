/** Shared assertions for API responses so every API test checks the same basics. */
import { expect, type APIResponse } from '@playwright/test';

export async function verifyStatus(response: APIResponse, expected: number): Promise<void> {
  const body = response.ok() ? '' : await response.text();
  expect(response.status(), `Unexpected status for ${response.url()}\n${body}`).toBe(expected);
}

export function verifyAmount(actual: number, expected: number, label = 'amount'): void {
  expect(Math.round(actual * 100), `${label} mismatch`).toBe(Math.round(expected * 100));
}

export function verifyHeaders(response: APIResponse): void {
  expect(response.headers()['content-type']).toContain('application/json');
  expect(response.headers()['x-correlation-id'], 'correlation id should be returned for tracing').toBeTruthy();
}
