/**
 * Small structured logger. Every message is masked, prefixed with the level, timestamp and
 * the current test title, so CI logs stay readable when many workers write in parallel.
 */
import { maskObject, maskText } from './masking';

type Level = 'debug' | 'info' | 'warn' | 'error';
const ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold: Level = (process.env.LOG_LEVEL as Level | undefined) ?? 'info';

function write(level: Level, scope: string, message: string, meta?: unknown): void {
  if (ORDER[level] < ORDER[threshold]) return;
  const worker = process.env.TEST_WORKER_INDEX ?? '-';
  const line = `${new Date().toISOString()} [${level.toUpperCase()}] [w${worker}] [${scope}] ${maskText(message)}`;
  const payload = meta === undefined ? '' : ` ${JSON.stringify(maskObject(meta))}`;
  const stream = level === 'error' || level === 'warn' ? process.stderr : process.stdout;
  stream.write(`${line}${payload}\n`);
}

export class Logger {
  constructor(private readonly scope: string) {}

  debug(message: string, meta?: unknown): void {
    write('debug', this.scope, message, meta);
  }
  info(message: string, meta?: unknown): void {
    write('info', this.scope, message, meta);
  }
  warn(message: string, meta?: unknown): void {
    write('warn', this.scope, message, meta);
  }
  error(message: string, meta?: unknown): void {
    write('error', this.scope, message, meta);
  }
}

export const createLogger = (scope: string): Logger => new Logger(scope);
