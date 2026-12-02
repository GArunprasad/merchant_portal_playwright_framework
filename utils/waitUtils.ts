/**
 * Retry / polling helpers. Used for eventually-consistent backends (DynamoDB written by an
 * async Lambda, transaction settlement) instead of fixed sleeps.
 */
import { createLogger } from './logger';

const log = createLogger('wait');

export interface PollOptions {
  timeoutMs: number;
  intervalMs: number;
  description: string;
}

export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Polls `fn` until it returns a value accepted by `until`, or throws after timeout. */
export async function pollUntil<T>(
  fn: () => Promise<T>,
  until: (value: T) => boolean,
  { timeoutMs, intervalMs, description }: PollOptions,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let attempt = 0;
  let last: T | undefined;
  while (Date.now() < deadline) {
    attempt += 1;
    last = await fn();
    if (until(last)) {
      log.debug(`${description}: satisfied after ${attempt} attempt(s)`);
      return last;
    }
    await sleep(intervalMs);
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for: ${description}. Last value: ${JSON.stringify(last)}`);
}

export interface RetryOptions {
  retries: number;
  delayMs: number;
  backoffFactor?: number;
  retryOn?: (error: unknown) => boolean;
}

/** Retries a flaky *infrastructure* call (token endpoint, 503 from gateway). Never wraps assertions. */
export async function withRetry<T>(fn: () => Promise<T>, opts: RetryOptions): Promise<T> {
  const { retries, delayMs, backoffFactor = 2, retryOn = () => true } = opts;
  let delay = delayMs;
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt >= retries || !retryOn(error)) throw error;
      log.warn(`Attempt ${attempt + 1} failed, retrying in ${delay}ms`, { error: String(error) });
      await sleep(delay);
      delay *= backoffFactor;
    }
  }
}
