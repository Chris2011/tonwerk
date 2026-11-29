import { expect, test, type Page } from '@playwright/test';

// The AI assistant's wizard against a pretend Ollama (the requests to localhost:11434 are answered here).

const OLLAMA = 'http://localhost:11434';

/** Ollama with these models; a pull installs the model it names. */
async function fakeOllama(page: Page, models: string[]): Promise<void> {
  await page.route(`${OLLAMA}/v1/models`, (route) => route.fulfill({ json: { data: models.map((id) => ({ id })) } }));
  await page.route(`${OLLAMA}/api/tags`, (route) =>
    route.fulfill({ json: { models: models.map((name) => ({ name, details: { quantization_level: 'Q4_K_M' } })) } }),
  );
  await page.route(`${OLLAMA}/api/pull`, async (route) => {
    const { model } = route.request().postDataJSON() as { model: string };
    models.push(model);
    const lines = [{ status: 'pulling manifest' }, { status: 'pulling x', digest: 'x', total: 10, completed: 10 }, { status: 'success' }];
    await route.fulfill({ contentType: 'application/x-ndjson', body: lines.map((line) => JSON.stringify(line)).join('\n') });
  });
}

test('the wizard sets up Ollama: connection test, a recommended model installed with one click, saved at the end', async ({ page }) => {
  await fakeOllama(page, ['qwen3:8b', 'mistral:7b']);
  await page.goto('/ai-assistant');
  await page.getByTestId('ai-set-up').click();
  await expect(page.getByTestId('ai-wizard')).toBeVisible();
  await expect(page.getByTestId('ai-provider-ollama').getByRole('radio')).toBeChecked();

  await page.getByTestId('ai-next').click();
  await expect(page.getByTestId('ai-base-url')).toHaveValue(`${OLLAMA}/v1`);
  await page.getByTestId('ai-test').click();
  await expect(page.getByTestId('ai-connected')).toContainText('2');

  // the installed preset is chosen by itself; another model is listed on its own
  await page.getByTestId('ai-next').click();
  await expect(page.getByTestId('ai-preset-qwen3:8b').getByRole('radio')).toBeChecked();
  await expect(page.getByRole('button', { name: /mistral:7b/ })).toBeVisible();
  await page.getByTestId('ai-install-qwen2.5:3b').click();
  await expect(page.getByTestId('ai-preset-qwen2.5:3b').getByRole('radio')).toBeChecked();
  await expect(page.getByTestId('ai-model')).toHaveValue('qwen2.5:3b');

  await page.getByTestId('ai-next').click();
  await expect(page.getByTestId('ai-wizard-done')).toContainText('qwen2.5:3b');
  await page.getByTestId('ai-start').click();
  await expect(page.getByTestId('ai-status')).toContainText('qwen2.5:3b');
  await page.reload();
  await expect(page.getByTestId('ai-status')).toContainText('qwen2.5:3b');
});

test('the wizard says when the AI server cannot be reached, and keeps the old settings when closed', async ({ page }) => {
  await page.route(`${OLLAMA}/**`, (route) => route.abort());
  await page.goto('/ai-assistant');
  await page.getByTestId('ai-set-up').click();
  await page.getByTestId('ai-next').click();
  await page.getByTestId('ai-test').click();
  await expect(page.getByTestId('ai-error')).toContainText('OLLAMA_ORIGINS');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('ai-wizard')).toBeHidden();
  await expect(page.getByTestId('ai-set-up')).toBeVisible();
});
