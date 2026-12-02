/**
 * Called by CI after the test step (if: failure() or always()).
 * Reads Playwright's JSON report, builds a summary and sends Slack + email.
 *   npx tsx scripts/notify-results.ts --suite "Nightly Regression"
 */
import * as fs from 'fs';
import { buildSlackPayload, sendEmail, sendSlack, type RunSummary } from '../utils/notificationHelper';
import { createLogger } from '../utils/logger';

const log = createLogger('notify-results');

interface JsonSpec {
  title: string;
  tests: { status: 'expected' | 'unexpected' | 'flaky' | 'skipped'; projectName: string }[];
}
interface JsonSuite {
  title: string;
  specs?: JsonSpec[];
  suites?: JsonSuite[];
}
interface JsonReport {
  suites: JsonSuite[];
  stats: { expected: number; unexpected: number; flaky: number; skipped: number; duration: number };
}

function collectFailures(suites: JsonSuite[], parent = ''): string[] {
  return suites.flatMap((s) => {
    const name = parent ? `${parent} > ${s.title}` : s.title;
    const own = (s.specs ?? []).filter((sp) => sp.tests.some((t) => t.status === 'unexpected')).map((sp) => `${name} > ${sp.title}`);
    return [...own, ...collectFailures(s.suites ?? [], name)];
  });
}

async function main(): Promise<void> {
  const suiteArg = process.argv.indexOf('--suite');
  const suite = suiteArg > -1 ? (process.argv[suiteArg + 1] ?? 'Playwright') : 'Playwright';
  const file = process.env.PW_JSON_REPORT ?? 'reports/json/results.json';
  const report = JSON.parse(fs.readFileSync(file, 'utf-8')) as JsonReport;

  const runUrl = process.env.GITHUB_RUN_ID
    ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
    : undefined;

  const summary: RunSummary = {
    environment: process.env.TEST_ENV ?? 'qa',
    suite,
    passed: report.stats.expected,
    failed: report.stats.unexpected,
    flaky: report.stats.flaky,
    skipped: report.stats.skipped,
    durationMs: report.stats.duration,
    failedTests: collectFailures(report.suites),
    runUrl,
    reportUrl: process.env.REPORT_URL,
    branch: process.env.GITHUB_REF_NAME,
  };

  const onlyOnFailure = process.env.NOTIFY_ON !== 'always';
  if (onlyOnFailure && summary.failed === 0) {
    log.info('No failures - skipping notifications');
    return;
  }

  if (process.env.SLACK_WEBHOOK_URL) {
    await sendSlack({ webhookUrl: process.env.SLACK_WEBHOOK_URL }, summary);
  } else {
    log.warn('SLACK_WEBHOOK_URL not set; payload would be:', buildSlackPayload(summary));
  }

  if (process.env.SMTP_HOST && process.env.NOTIFY_EMAIL_TO) {
    await sendEmail(
      {
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT ?? 587),
        user: process.env.SMTP_USER,
        password: process.env.SMTP_PASSWORD,
        from: process.env.NOTIFY_EMAIL_FROM ?? 'automation@example.com',
        to: process.env.NOTIFY_EMAIL_TO,
      },
      summary,
    );
  }
}

main().catch((err: unknown) => {
  log.error('Notification failed', { error: String(err) });
  process.exitCode = 1;
});
