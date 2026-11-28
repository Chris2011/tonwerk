// Builds the icons of the installed app (PWA, manifest) from the logo, src/shell/logo.svg, into public/icons/:
// - icon-192.png, icon-512.png: the logo as it is (rounded tile, transparent corners),
// - maskable-512.png: full-bleed amber with the logo inside the safe zone, for systems that cut their own shape,
// - apple-touch-icon.png (180): full-bleed as well – iOS fills transparent corners with black.
// Renders with the Chrome that Playwright already uses for the tests, so no image library is needed.
// Usage: node scripts/build-app-icons.mjs (after changing the logo).
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const svg = readFileSync(new URL('../src/shell/logo.svg', import.meta.url), 'utf8');
const logo = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const AMBER = 'linear-gradient(#f8b84a, #e8890c)';
const ICONS = [
  { file: 'icon-192.png', size: 192, scale: 1, background: 'transparent' },
  { file: 'icon-512.png', size: 512, scale: 1, background: 'transparent' },
  { file: 'maskable-512.png', size: 512, scale: 0.72, background: AMBER },
  { file: 'apple-touch-icon.png', size: 180, scale: 0.9, background: AMBER },
];

mkdirSync(new URL('../public/icons/', import.meta.url), { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
const page = await browser.newPage();
for (const { file, size, scale, background } of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<body style="margin:0;display:grid;place-items:center;width:${size}px;height:${size}px;background:${background}">` +
      `<img src="${logo}" width="${size * scale}" height="${size * scale}"></body>`,
  );
  await page.locator('img').evaluate((img) => img.decode());
  await page.screenshot({ path: fileURLToPath(new URL(`../public/icons/${file}`, import.meta.url)), omitBackground: true });
}
await browser.close();
