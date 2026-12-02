/**
 * BrowserStack Automate for Playwright.
 * Playwright connects to BrowserStack's CDP endpoint with the capabilities in the URL.
 * Credentials come from CI secrets; the build name groups all shards of one CI run.
 */
export interface BrowserStackCaps {
  browser: string;
  browser_version: string;
  os: string;
  os_version: string;
}

export const BrowserStackTargets: Record<string, BrowserStackCaps> = {
  'chrome-win11': { browser: 'chrome', browser_version: 'latest', os: 'Windows', os_version: '11' },
  'edge-win11': { browser: 'edge', browser_version: 'latest', os: 'Windows', os_version: '11' },
  'webkit-mac': { browser: 'playwright-webkit', browser_version: 'latest', os: 'OS X', os_version: 'Sonoma' },
};

export function browserStackWsEndpoint(target: keyof typeof BrowserStackTargets): string {
  const caps = BrowserStackTargets[target];
  if (!caps) throw new Error(`Unknown BrowserStack target ${String(target)}`);
  const fullCaps = {
    ...caps,
    'browserstack.username': process.env.BROWSERSTACK_USERNAME ?? '',
    'browserstack.accessKey': process.env.BROWSERSTACK_ACCESS_KEY ?? '',
    'browserstack.local': process.env.BROWSERSTACK_LOCAL ?? 'false',
    'browserstack.debug': 'true',
    'browserstack.networkLogs': 'false', // keep payment payloads out of vendor logs
    project: 'Merchant and Staff Portal Automation',
    build: process.env.BROWSERSTACK_BUILD_NAME ?? `local-${new Date().toISOString().slice(0, 10)}`,
    name: 'Playwright regression',
    'client.playwrightVersion': '1.x',
  };
  return `wss://cdp.browserstack.com/playwright?caps=${encodeURIComponent(JSON.stringify(fullCaps))}`;
}
