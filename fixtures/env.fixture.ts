/** Layer 1: environment + run metadata (worker scoped - built once per worker). */
import { test as base } from '@playwright/test';
import { getEnv, type EnvConfig } from '../config/environments';
import { RUN_ID } from '../utils/testDataFactory';

export interface EnvWorkerFixtures {
  env: EnvConfig;
  runId: string;
}

export const envTest = base.extend<object, EnvWorkerFixtures>({
  env: [async ({}, use) => use(getEnv()), { scope: 'worker' }],
  runId: [async ({}, use) => use(RUN_ID), { scope: 'worker' }],
});
