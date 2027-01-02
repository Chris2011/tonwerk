import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect, test, type Page } from '@playwright/test';
import { riffWav } from '../fixtures/riff';

const APP = process.env.TONWERK_EXE ?? 'src-tauri/target/release/tonwerk.exe';
const PORT = 9333;

let app: ChildProcess;
let page: Page;

test.beforeAll(async () => {
  app = spawn(APP, {
    env: {
      ...process.env,
      // a folder of its own: never the songs of whoever runs this
      WEBVIEW2_USER_DATA_FOLDER: mkdtempSync(join(tmpdir(), 'tonwerk-desktop-')),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT} --use-fake-device-for-media-stream --use-fake-ui-for-media-stream --lang=en-US`,
    },
  });
  await expect
    .poll(
      () =>
        fetch(`http://127.0.0.1:${PORT}/json/version`).then(
          (answer) => answer.ok,
          () => false,
        ),
      { timeout: 60_000 },
    )
    .toBe(true);
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`);
  await expect.poll(() => browser.contexts()[0]?.pages().length ?? 0).toBeGreaterThan(0);
  page = browser.contexts()[0]!.pages()[0]!;
});
test.afterAll(() => app.kill());

test('the desktop app starts, keeps its pages to itself and has what the web app needs', async () => {
  await page.getByTestId('onboarding-later').click();
  await expect(page).toHaveTitle(/Tonwerk/);
  // a page of its own address, as after a reload
  await page.goto(new URL('/transcribe', page.url()).href);
  await expect(page.getByTestId('transcribe-file')).toBeVisible();
  const has = await page.evaluate(async () => ({
    secure: isSecureContext,
    worklet: 'audioWorklet' in AudioContext.prototype,
    files: await navigator.storage.getDirectory().then(
      () => true,
      () => false,
    ),
    microphone: await navigator.mediaDevices.getUserMedia({ audio: true }).then(
      () => true,
      () => false,
    ),
    serviceWorkers: (await navigator.serviceWorker?.getRegistrations())?.length ?? 0,
    // pages get no way to call into the system: there is no capability file
    tauri: '__TAURI__' in window,
  }));
  expect(has).toEqual({ secure: true, worklet: true, files: true, microphone: true, serviceWorkers: 0, tauri: false });
});

test('a recording becomes notes: workers, WebAssembly and storage work', async () => {
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('transcribe-file').click();
  await (await chooser).setFiles({ name: 'Riff.wav', mimeType: 'audio/wav', buffer: Buffer.from(riffWav()) });
  await page.getByTestId('transcribe-make').click();
  await expect(page.getByTestId('transcribe-done')).toContainText('notes written', { timeout: 90_000 });
});
