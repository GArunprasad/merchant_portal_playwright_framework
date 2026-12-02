/**
 * Contract checks for API responses using zod. A failed parse produces a readable list of
 * paths and reasons, attached to the Playwright report.
 */
import { expect } from '@playwright/test';
import type { z } from 'zod';

export function validateSchema<S extends z.ZodType>(schema: S, payload: unknown): z.infer<S> {
  const result = schema.safeParse(payload);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('\n');
    throw new Error(`Schema validation failed:\n${issues}`);
  }
  return result.data;
}

/** Assertion-style variant so ESLint's expect-expect rule recognises it in tests. */
export function expectSchema<S extends z.ZodType>(schema: S, payload: unknown): z.infer<S> {
  const result = schema.safeParse(payload);
  expect(result.success, result.success ? '' : JSON.stringify(result.error.issues, null, 2)).toBe(true);
  return validateSchema(schema, payload);
}
