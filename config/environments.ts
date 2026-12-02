/**
 * Environment loader.
 * Picks the target environment from TEST_ENV (qa | dev), loads the matching .env.<env> file
 * and exposes one strongly typed, frozen config object to the rest of the framework.
 * CI injects the same keys from GitHub Secrets, so no .env file is needed there.
 */
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

export type EnvName = 'qa' | 'dev';

export interface PortalUser {
  readonly username: string;
  readonly password: string;
}

export interface EnvConfig {
  readonly name: EnvName;
  readonly merchantPortalUrl: string;
  readonly staffPortalUrl: string;
  readonly paymentsApiUrl: string;
  readonly merchantApiUrl: string;
  readonly merchantAdmin: PortalUser;
  readonly staffUser: PortalUser;
  readonly api: { readonly clientId: string; readonly clientSecret: string; readonly tokenPath: string };
  readonly aws: {
    readonly region: string;
    readonly otpTable: string;
    readonly merchantTable: string;
    readonly orderTable: string;
    readonly transactionTable: string;
  };
  readonly staticOtp: string;
  readonly merchants: { readonly points: string; readonly token: string; readonly standard: string };
  readonly notify: {
    readonly slackWebhookUrl?: string;
    readonly smtpHost?: string;
    readonly smtpPort: number;
    readonly smtpUser?: string;
    readonly smtpPassword?: string;
    readonly emailTo?: string;
    readonly emailFrom?: string;
  };
}

const SUPPORTED_ENVS: readonly EnvName[] = ['qa', 'dev'];

function resolveEnvName(): EnvName {
  const raw = (process.env.TEST_ENV ?? 'qa').toLowerCase();
  if (!SUPPORTED_ENVS.includes(raw as EnvName)) {
    throw new Error(`Unsupported TEST_ENV "${raw}". Use one of: ${SUPPORTED_ENVS.join(', ')}`);
  }
  return raw as EnvName;
}

function loadDotEnv(env: EnvName): void {
  const file = path.resolve(__dirname, '..', `.env.${env}`);
  if (fs.existsSync(file)) {
    dotenv.config({ path: file, override: false });
  }
}

function required(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function optional(key: string, fallback = ''): string {
  return process.env[key] ?? fallback;
}

function buildConfig(): EnvConfig {
  const name = resolveEnvName();
  loadDotEnv(name);

  return Object.freeze<EnvConfig>({
    name,
    merchantPortalUrl: required('MERCHANT_PORTAL_URL'),
    staffPortalUrl: required('STAFF_PORTAL_URL'),
    paymentsApiUrl: required('PAYMENTS_API_URL'),
    merchantApiUrl: required('MERCHANT_API_URL'),
    merchantAdmin: { username: required('MERCHANT_ADMIN_USER'), password: required('MERCHANT_ADMIN_PASSWORD') },
    staffUser: { username: required('STAFF_USER'), password: required('STAFF_PASSWORD') },
    api: {
      clientId: required('API_CLIENT_ID'),
      clientSecret: required('API_CLIENT_SECRET'),
      tokenPath: optional('API_TOKEN_PATH', '/oauth2/token'),
    },
    aws: {
      region: optional('AWS_REGION', 'ap-southeast-2'),
      otpTable: required('DDB_OTP_TABLE'),
      merchantTable: required('DDB_MERCHANT_TABLE'),
      orderTable: required('DDB_ORDER_TABLE'),
      transactionTable: required('DDB_TRANSACTION_TABLE'),
    },
    staticOtp: required('STATIC_OTP'),
    merchants: {
      points: required('POINTS_MERCHANT_ID'),
      token: required('TOKEN_MERCHANT_ID'),
      standard: required('STANDARD_MERCHANT_ID'),
    },
    notify: {
      slackWebhookUrl: optional('SLACK_WEBHOOK_URL') || undefined,
      smtpHost: optional('SMTP_HOST') || undefined,
      smtpPort: Number(optional('SMTP_PORT', '587')),
      smtpUser: optional('SMTP_USER') || undefined,
      smtpPassword: optional('SMTP_PASSWORD') || undefined,
      emailTo: optional('NOTIFY_EMAIL_TO') || undefined,
      emailFrom: optional('NOTIFY_EMAIL_FROM') || undefined,
    },
  });
}

let cached: EnvConfig | undefined;

/** Lazily built so importing this module never throws during `tsc` or lint. */
export function getEnv(): EnvConfig {
  cached ??= buildConfig();
  return cached;
}

/** Safety guard used by the static OTP helper: the framework must never run against production. */
export function assertNonProd(env: EnvConfig = getEnv()): void {
  const urls = [env.merchantPortalUrl, env.staffPortalUrl, env.paymentsApiUrl];
  if (urls.some((u) => !/-(qa|dev)\./i.test(u))) {
    throw new Error('Refusing to run: one or more URLs do not look like a QA/DEV environment.');
  }
}
