import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type FullConfig } from '@playwright/test';

/** Where the state of a returning user is kept for the tests (outside `test-results/`, which Playwright empties). */
export const RETURNING_USER = join(tmpdir(), 'tonwerk-returning-user.json');

/**
 * On the very first start Tonwerk opens its assistant. Most tests are about other things, so they start as
 * someone who has been here before and left the assistant with "Later". Tests of the first start use a fresh
 * state instead (`test.use({ storageState: { cookies: [], origins: [] } })`).
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const { channel, locale } = config.projects[0]!.use;
  const browser = await chromium.launch({ channel });
  const page = await browser.newPage({ locale });
  // Every server is its own origin with its own storage: leave the assistant on each.
  for (const origin of new Set(config.projects.map((project) => project.use.baseURL!))) {
    await page.goto(origin);
    await page.getByTestId('onboarding-later').click();
    await page.waitForURL(/\/$/);
  }
  await page.context().storageState({ path: RETURNING_USER, indexedDB: true });
  await browser.close();
}
