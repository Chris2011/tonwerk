import { expect, test } from '@playwright/test';

/** A plugin package at an address of its own (served by the test), our own: a page with a counter. */
const BASE = 'https://plugins.example.test/hello/';
const FILES: Record<string, { type: string; body: string }> = {
  'package.json': {
    type: 'application/json',
    body: JSON.stringify({ name: 'Hello', version: '0.1.0', tonwerk: { id: 'hello', main: 'plugin.js', permissions: ['midi'] } }),
  },
  'plugin.js': {
    type: 'text/javascript',
    body: `import { h, ref } from "vue";
import { API_VERSION } from "@/plugin-api";
import { TwButton } from "@/shared/ui";
const View = { setup() { const n = ref(0); return () => h(TwButton, { 'data-testid': 'hello-count', onClick: () => n.value++ }, () => 'Clicked ' + n.value); } };
export default {
  manifest: { id: 'hello', name: 'Hello', description: 'A plugin from a package.', version: '0.1.0', apiVersion: API_VERSION, permissions: ['midi'] },
  activate(ctx) { ctx.ui.registerRoute({ path: '/hello', component: View }); },
};`,
  },
};

test.beforeEach(async ({ page }) => {
  await page.route(`${BASE}**`, (route) => {
    const file = FILES[route.request().url().slice(BASE.length)];
    return file
      ? route.fulfill({ contentType: file.type, body: file.body, headers: { 'access-control-allow-origin': '*' } })
      : route.fulfill({ status: 404, body: '', headers: { 'access-control-allow-origin': '*' } });
  });
});

test('a plugin from an address: shown before it runs, installed, kept after a reload, removed', async ({ page }) => {
  await page.goto('/plugins');
  await page.getByTestId('plugin-install-address').fill(BASE);
  await page.getByTestId('plugin-install-check').click();
  const confirm = page.getByTestId('plugin-install-confirm');
  await expect(confirm).toContainText('Hello');
  await expect(confirm).toContainText('0.1.0');
  await expect(confirm).toContainText('MIDI devices');
  await page.getByTestId('plugin-install-confirm-button').click();

  const card = page.getByTestId('plugin-hello');
  await expect(card).toContainText('Installed plugin');
  await expect(card).toContainText('Active');

  // its page runs on the app's Vue and UI library – and comes back after a reload, from the browser
  await page.goto('/hello');
  await page.getByTestId('hello-count').click();
  await expect(page.getByTestId('hello-count')).toHaveText('Clicked 1');

  await page.goto('/plugins');
  await page.getByTestId('plugin-hello').getByTestId('plugin-remove').click();
  await expect(page.getByTestId('plugin-hello')).toHaveCount(0);
  await page.goto('/hello');
  await expect(page.getByTestId('hello-count')).toHaveCount(0);
});

test("the portal's install link opens the question – nothing installs by itself", async ({ page }) => {
  await page.goto(`/plugins?install=${encodeURIComponent(BASE)}`);
  await expect(page.getByTestId('plugin-install-confirm')).toContainText('Hello');
  await expect(page).toHaveURL(/\/plugins$/);
  await expect(page.getByTestId('plugin-hello')).toHaveCount(0);
});

test('an address without a plugin package is refused, nothing runs', async ({ page }) => {
  await page.goto('/plugins');
  await page.getByTestId('plugin-install-address').fill('https://plugins.example.test/nothing/');
  await page.getByTestId('plugin-install-check').click();
  await expect(page.getByTestId('plugin-install')).toContainText('could not be loaded');
  await expect(page.getByTestId('plugin-install-confirm')).toHaveCount(0);
});
