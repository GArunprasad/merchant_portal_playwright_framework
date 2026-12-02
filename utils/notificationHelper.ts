/**
 * Failure notifications. CI calls scripts/notify-results.ts after the run; it reads the
 * JSON summary and posts to Slack (incoming webhook) and sends an email summary (SMTP).
 * Only counts, test titles and links are sent - no payloads, card data or OTPs.
 */
import nodemailer from 'nodemailer';
import { createLogger } from './logger';
import { maskText } from './masking';

const log = createLogger('notify');

export interface RunSummary {
  environment: string;
  suite: string;
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
  durationMs: number;
  failedTests: string[];
  reportUrl?: string;
  runUrl?: string;
  branch?: string;
}

export interface SlackConfig {
  webhookUrl: string;
}

export interface EmailConfig {
  host: string;
  port: number;
  user?: string;
  password?: string;
  from: string;
  to: string;
}

const status = (s: RunSummary): string => (s.failed > 0 ? 'FAILED' : 'PASSED');

export function buildSlackPayload(s: RunSummary): Record<string, unknown> {
  const icon = s.failed > 0 ? ':red_circle:' : ':large_green_circle:';
  const failures = s.failedTests.slice(0, 10).map((t) => `• ${maskText(t)}`).join('\n') || 'None';
  return {
    text: `${icon} ${s.suite} ${status(s)} on ${s.environment.toUpperCase()}`,
    blocks: [
      { type: 'header', text: { type: 'plain_text', text: `${s.suite} - ${status(s)} (${s.environment.toUpperCase()})` } },
      {
        type: 'section',
        fields: [
          { type: 'mrkdwn', text: `*Passed:* ${s.passed}` },
          { type: 'mrkdwn', text: `*Failed:* ${s.failed}` },
          { type: 'mrkdwn', text: `*Flaky:* ${s.flaky}` },
          { type: 'mrkdwn', text: `*Duration:* ${Math.round(s.durationMs / 60000)} min` },
        ],
      },
      { type: 'section', text: { type: 'mrkdwn', text: `*Failed tests:*\n${failures}` } },
      {
        type: 'context',
        elements: [{ type: 'mrkdwn', text: `Branch: ${s.branch ?? '-'} | <${s.runUrl ?? '#'}|CI run> | <${s.reportUrl ?? '#'}|Report>` }],
      },
    ],
  };
}

export function buildEmailHtml(s: RunSummary): string {
  const rows = s.failedTests.map((t) => `<li>${maskText(t)}</li>`).join('');
  return `
    <h2>${s.suite} - ${status(s)} on ${s.environment.toUpperCase()}</h2>
    <table border="1" cellpadding="6" cellspacing="0">
      <tr><th>Passed</th><th>Failed</th><th>Flaky</th><th>Skipped</th><th>Duration</th></tr>
      <tr><td>${s.passed}</td><td>${s.failed}</td><td>${s.flaky}</td><td>${s.skipped}</td><td>${Math.round(s.durationMs / 60000)} min</td></tr>
    </table>
    <h3>Failed tests</h3><ul>${rows || '<li>None</li>'}</ul>
    <p><a href="${s.runUrl ?? '#'}">CI run</a> | <a href="${s.reportUrl ?? '#'}">HTML / Allure report</a></p>`;
}

export async function sendSlack(config: SlackConfig, summary: RunSummary): Promise<void> {
  const res = await fetch(config.webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildSlackPayload(summary)),
  });
  if (!res.ok) throw new Error(`Slack webhook returned ${res.status}`);
  log.info('Slack notification sent');
}

export async function sendEmail(config: EmailConfig, summary: RunSummary): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: config.user ? { user: config.user, pass: config.password ?? '' } : undefined,
  });
  await transporter.sendMail({
    from: config.from,
    to: config.to,
    subject: `[Automation] ${summary.suite} ${status(summary)} - ${summary.environment.toUpperCase()} (${summary.failed} failed)`,
    html: buildEmailHtml(summary),
  });
  log.info(`Email summary sent to ${config.to}`);
}
