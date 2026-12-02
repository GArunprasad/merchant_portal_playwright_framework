/** Layer 2: API clients + DynamoDB/OTP helpers. */
import { DynamoDbHelper } from '../utils/dynamoDbHelper';
import { OtpHelper } from '../utils/otpHelper';
import { PaymentsApiClient } from '../api/clients/PaymentsApiClient';
import { MerchantApiClient } from '../api/clients/MerchantApiClient';
import { envTest } from './env.fixture';

export interface BackendFixtures {
  paymentsApi: PaymentsApiClient;
  merchantApi: MerchantApiClient;
  otp: OtpHelper;
}

export interface BackendWorkerFixtures {
  dynamo: DynamoDbHelper;
}

export const backendTest = envTest.extend<BackendFixtures, BackendWorkerFixtures>({
  // one AWS client per worker - cheap to reuse, expensive to create per test
  dynamo: [async ({ env }, use) => use(new DynamoDbHelper(env.aws.region)), { scope: 'worker' }],

  // `request` is Playwright's built-in APIRequestContext, isolated per test
  paymentsApi: async ({ request, env }, use) => use(new PaymentsApiClient(request, env.paymentsApiUrl)),
  merchantApi: async ({ request, env }, use) => use(new MerchantApiClient(request, env.merchantApiUrl)),
  otp: async ({ dynamo }, use) => use(new OtpHelper(dynamo)),
});
