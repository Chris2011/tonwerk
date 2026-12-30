import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

/**
 * Acceptance of the notation editor (MASTERPLAN 8, P9), on the production build: the same tune once written on the staff
 * and once typed as text is the same as text, and the same as a file. What the files say is `notation.acceptance.test.ts`.
 */
const where = (page: Page) => page.getByTestId('tab-where');
const text = (page: Page) => page.getByTestId('text-area');

async function begin(page: Page): Promise<void> {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-violin').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('mode-pro').click();
}
async function files(page: Page): Promise<Record<string, Buffer>> {
  const saved: Record<string, Buffer> = {};
  for (const format of ['guitar-pro', 'musicxml', 'midi', 'abc']) {
    await page.getByTestId('tab-save').click();
    const download = page.waitForEvent('download');
    await page.getByTestId(`tab-save-${format}`).click();
    saved[format] = await readFile(await (await download).path());
  }
  return saved;
}

test('acceptance: the same tune drawn and typed, in step, and saved for four programs', async ({ page, browser }) => {
  test.setTimeout(120_000);
  await begin(page);
  await page.getByTestId('staff-key').selectOption('7:major');
  await page.getByRole('heading', { level: 1 }).click();
  for (const key of ['g', 'b', 'd', 'g']) {
    await page.keyboard.press(key);
  }
  await expect(where(page)).toContainText('Bar 2, beat 1');
  await page.getByTestId('tab-length-2').click();
  await page.keyboard.press('f');
  await page.getByTestId('tab-length-4').click();
  await page.keyboard.press('e');
  await page.keyboard.press('ArrowLeft');
  await page.getByTestId('staff-staccato').click();
  await page.getByTestId('editor-switch').click();
  await page.getByTestId('text-format-abc').click();
  await expect(text(page)).toHaveValue(/K:G\n[^]*G B d g \| f2 \.e z \|\]/, { timeout: 20_000 });
  const drawn = await text(page).inputValue();

  const other = await (await browser.newContext()).newPage();
  await begin(other);
  await other.getByTestId('editor-switch').click();
  await other.getByTestId('text-format-abc').click();
  await expect(text(other)).toHaveValue(/K:C/, { timeout: 20_000 });
  await text(other).fill(`${/^T:.*$/m.exec(drawn)![0]}\nM:4/4\nL:1/4\nQ:1/4=120\nK:G\nG B d g | f2 .e z |\n`);
  // the staff has it
  await other.getByTestId('editor-switch').click();
  await expect(where(other)).toContainText('Bar 1, beat 1: G4', { timeout: 20_000 });

  const [one, two] = [await files(page), await files(other)];
  for (const format of ['musicxml', 'midi', 'abc']) {
    expect(two[format]!.equals(one[format]!), format).toBe(true);
  }
  // a zip file, with the time it was made
  expect(one['guitar-pro']!.subarray(0, 2).toString()).toBe('PK');
  expect(two['guitar-pro']!.length).toBeGreaterThan(1000);
});
