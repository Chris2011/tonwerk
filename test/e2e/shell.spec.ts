import { expect, test } from '@playwright/test';
import { stored } from './stored';

test('home shows the areas', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What would you like to do today?');
  // Simple mode: the six main things, one card on top that says where to start, the rest behind "More".
  const tiles = page.locator('[data-testid^="tile-"]');
  await expect(tiles).toHaveCount(6);
  await expect(page.getByTestId('home-start')).toContainText('Start here');
  await page.getByTestId('home-more').click();
  await expect(tiles).toHaveCount(17);
  await page.getByTestId('tile-glossary.open').click();
  await expect(page).toHaveURL(/\/glossary$/); // before that, back would leave the app
  await page.goBack();
  await expect(tiles).toHaveCount(17); // still open
  // One tile for songs, whatever plays them.
  await expect(page.locator('[data-testid^="tile-"][href="/library"]')).toHaveCount(1);
  await page.getByTestId('home-more').click();
  await expect(tiles).toHaveCount(6);
  await page.getByTestId('mode-pro').click();
  await expect(tiles).toHaveCount(18); // and the scripts
  await expect(page.getByTestId('home-more')).toHaveCount(0);
});

test('the command palette is there in simple mode too, and runs plugin commands', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('mode-simple')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('open-palette')).toBeVisible();
  await page.keyboard.press('Control+K');
  const palette = page.getByTestId('palette');
  await expect(palette).toBeVisible();
  await palette.getByRole('combobox').fill('say hello');
  await page.keyboard.press('Enter');
  await expect(palette).toBeHidden();
  // other messages may be up too ("works without internet")
  await expect(page.getByTestId('toast').filter({ hasText: 'Hello from the example plugin' })).toBeVisible();
});

test('plugins have their own page, and switching persists', async ({ page }) => {
  // Simple mode: behind the settings, not in the main navigation.
  await page.goto('/settings');
  await expect(page.getByTestId('nav-plugins')).toHaveCount(0);
  await page.getByTestId('settings-plugins').click();
  await expect(page).toHaveURL(/\/plugins$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Plugins');

  const tuner = page.getByTestId('plugin-tuner');
  await expect(tuner).toContainText('Core plugin');
  await tuner.getByRole('button', { name: 'Turn off' }).click();
  await expect(tuner).toContainText('Turned off');
  await expect.poll(() => stored(page, 'disabledPlugins')).toContain('tuner');

  await page.reload();
  await expect(page.getByTestId('plugin-tuner')).toContainText('Turned off');
  await page.goto('/');
  await expect(page.locator('[data-testid^="tile-"]')).toHaveCount(5);
  await expect(page.getByTestId('tile-tuner.open')).toHaveCount(0);
});

test('the plugins page groups plugins by package, and a package switches as a whole', async ({ page }) => {
  await page.goto('/plugins');
  const riffwerk = page.getByTestId('package-riffwerk');
  await expect(riffwerk.getByRole('heading', { level: 2 })).toHaveText('Riffwerk');
  await expect(riffwerk.getByTestId('plugin-tuner')).toBeVisible();
  await expect(page.getByTestId('package-shared').getByTestId('plugin-glossary')).toBeVisible();

  await riffwerk.getByRole('button', { name: 'Turn all off' }).click();
  await expect(riffwerk.getByTestId('plugin-tuner')).toContainText('Turned off');
  await expect(riffwerk.getByTestId('plugin-tab-player')).toContainText('Turned off');
  await expect(page.getByTestId('plugin-glossary')).toContainText('Active');

  await riffwerk.getByRole('button', { name: 'Turn all on' }).click();
  await expect(riffwerk.getByTestId('plugin-tuner')).toContainText('Active');
});

test('settings change mode and theme', async ({ page }) => {
  await page.goto('/settings');
  await page.getByTestId('theme-dark').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'tonwerk-dark');
  await page.getByRole('radio', { name: /Pro/ }).first().check();
  await expect.poll(() => stored(page, 'mode')).toBe('pro');
  await page.reload();
  await expect(page.getByTestId('mode-pro')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'tonwerk-dark');
});

test('phones navigate with the bottom dock', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await expect(page.getByTestId('dock-nav-plugins')).toHaveCount(0);
  await page.getByTestId('dock-nav-settings').click();
  await expect(page).toHaveURL(/\/settings$/);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBe(0);
});

test('the glossary is a plugin with a tile, a page and a search', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('home-more').click();
  await page.getByTestId('tile-glossary.open').click();
  await expect(page).toHaveURL(/\/glossary$/);
  // every term the plugins register: the glossary's own and those of the others
  await expect(page.getByTestId('glossary-list').getByRole('listitem')).toHaveCount(147);
  await page.getByRole('searchbox', { name: 'Search terms' }).fill('capo');
  await expect(page.getByTestId('glossary-list').getByRole('listitem')).toHaveCount(1);
  await expect(page.getByTestId('glossary-list')).toContainText('Capo');
});

test('the language can be switched in the settings and is remembered', async ({ page }) => {
  await page.goto('/settings');
  await page.getByTestId('locale-settings').selectOption('de');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Einstellungen');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Einstellungen');

  // Without the plugin, Tonwerk is English again. Pro mode has the plugins in the main navigation.
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('nav-plugins').click();
  await page.getByTestId('plugin-languages').getByRole('button', { name: 'Ausschalten' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Plugins');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByTestId('plugin-languages')).toContainText('Turned off');
});

test('desktop has a language dropdown in the header, phones use the settings', async ({ page }) => {
  await page.goto('/');
  const header = page.getByTestId('locale-header');
  await expect(header).toHaveValue('en');
  await header.selectOption('de');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Was möchtest du heute machen?');
  await expect(page.getByTestId('locale-header')).toHaveValue('de');

  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByTestId('locale-header')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
});

test('first start follows the browser language', async ({ browser }) => {
  // A really first start: no stored state (new contexts get the returning user's by default).
  const context = await browser.newContext({ locale: 'de-DE', storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto('/');
  // A first start: the assistant opens, already in German.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Willkommen bei Tonwerk');
  await context.close();
});

test('unknown pages show a friendly fallback', async ({ page }) => {
  await page.goto('/does-not-exist');
  await expect(page.getByRole('link', { name: 'Back to home' })).toBeVisible();
});

test('the metronome: a tile opens it, the lights follow the click, the tempo is kept', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('tile-metronome-ui.open').click();
  await expect(page).toHaveURL(/\/metronome-ui$/);
  await page.getByRole('button', { name: 'Faster' }).click();
  await expect(page.getByTestId('metronome-bpm')).toHaveText('101');
  // Simple mode: tempo, pendulum and lights only; beats per bar, tap and the silent mode are pro.
  await expect(page.getByTestId('metronome-pro')).toHaveCount(0);
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('metronome-beats-3').click();
  await expect(page.getByTestId('metronome-lights').locator('span')).toHaveCount(3);

  await page.getByTestId('metronome-toggle').click();
  await expect(page.getByTestId('metronome-toggle')).toHaveText('Stop');
  const lights = page.getByTestId('metronome-lights').locator('[data-on="true"]');
  await expect(lights).toHaveCount(1);
  const first = await page
    .getByTestId('metronome-lights')
    .locator('span')
    .evaluateAll((s) => s.findIndex((e) => e.dataset.on === 'true'));
  await expect
    .poll(() =>
      page
        .getByTestId('metronome-lights')
        .locator('span')
        .evaluateAll((s) => s.findIndex((e) => e.dataset.on === 'true')),
    )
    .not.toBe(first);
  // The pendulum swings to both sides.
  const rodAngle = () =>
    page.getByTestId('metronome-rod').evaluate((rod) => Number(/rotate\((-?[\d.e-]+)deg\)/.exec((rod as SVGElement).style.transform)?.[1]));
  await expect.poll(rodAngle).toBeGreaterThan(10);
  await expect.poll(rodAngle).toBeLessThan(-10);
  await page.getByTestId('metronome-toggle').click();
  await expect(lights).toHaveCount(0);

  await page.reload();
  await expect(page.getByTestId('metronome-bpm')).toHaveText('101');
});

test('an explanation is never cut off by the card around it (the metronome’s BPM)', async ({ page }) => {
  await page.goto('/metronome-ui');
  await page.getByRole('button', { name: 'BPM' }).hover();
  const tip = page.getByTestId('info-tip');
  await expect(tip).toContainText('Beats per minute');
  // Fully on screen, and on top: the point in its middle belongs to the tip, not to the card.
  const onTop = await tip.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.bottom - 6);
    return r.left >= 0 && r.right <= window.innerWidth && el.contains(hit);
  });
  expect(onTop).toBe(true);
});

test('keys: a key shows its notes and chords, and the German names', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('home-more').click();
  await page.getByTestId('tile-keys.open').click();
  await expect(page).toHaveURL(/\/keys$/);
  await expect(page.getByTestId('key-name')).toHaveText('C major');
  await expect(page.getByTestId('key-signature')).toHaveText('No ♯ or ♭');

  await page.getByTestId('key-tonic').selectOption({ label: 'F♯' });
  await expect(page).toHaveURL(/\/keys\/F%23$/);
  await expect(page.getByTestId('key-signature')).toHaveText('6 ♯');
  await expect(page.getByTestId('key-note')).toHaveText(['1F♯', '2G♯', '3A♯', '4B', '5C♯', '6D♯', '7E♯']);

  await page.goto('/keys/G');
  await expect(page.getByTestId('key-chord-name')).toHaveText(['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F♯dim']);
  await page.getByTestId('key-mode-minor').click();
  await expect(page.getByTestId('key-name')).toHaveText('G minor');
  await expect(page.getByTestId('key-signature')).toHaveText('2 ♭');
  await page.getByTestId('key-relative').click();
  await expect(page.getByTestId('key-name')).toHaveText('B♭ major');

  // the circle of fifths: tap D outside, then B minor inside; the key's chords are tinted
  await page.getByTestId('circle-outer-2').click();
  await expect(page.getByTestId('key-name')).toHaveText('D major');
  await expect(page.getByTestId('circle-outer-2')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-testid^="circle-"][data-state="inKey"]')).toHaveCount(5);
  await page.getByTestId('circle-inner-2').click();
  await expect(page.getByTestId('key-name')).toHaveText('B minor');

  // the key finder: D E F# G# A fit only A major / F# minor (as in the maintainer's sheet)
  const finder = page.getByTestId('finder-piano');
  const tap = async (midi: number) => {
    await finder.locator(`[data-midi="${midi}"]`).dispatchEvent('pointerdown');
    await finder.locator(`[data-midi="${midi}"]`).dispatchEvent('pointerup');
  };
  for (const midi of [62, 64, 66, 68, 69]) {
    await tap(midi);
  }
  await expect(page.getByTestId('finder-key')).toHaveText(['A major / F♯ minor']);
  await expect(page.getByTestId('finder-outside')).toHaveCount(0);
  await tap(65);
  await expect(page.getByTestId('finder-outside')).toContainText('one note outside');
  await page.getByTestId('finder-clear').click();
  await tap(60);
  await tap(64);
  await tap(67);
  await expect(page.getByTestId('finder-key')).toHaveText(['C major / A minor', 'G major / E minor', 'F major / D minor']);
  await page.getByTestId('finder-key').nth(1).click();
  await expect(page.getByTestId('key-name')).toHaveText('G major');

  // German: H and B, minor chords in lower case
  await page.getByTestId('locale-header').selectOption('de');
  await page.goto('/keys/Em');
  await expect(page.getByTestId('key-name')).toHaveText('e-Moll');
  await expect(page.getByTestId('key-note')).toHaveText(['1E', '2Fis', '3G', '4A', '5H', '6C', '7D']);
  await expect(page.getByTestId('key-chord-name')).toHaveText(['e', 'fis°', 'G', 'a', 'h', 'C', 'D']);
});

test('keys: the guide walks through it task by task and remembers where you are', async ({ page }) => {
  await page.goto('/keys');
  const title = page.getByTestId('guide-title');
  const task = page.getByTestId('guide-task');
  const next = page.getByTestId('guide-next');
  await expect(title).toHaveText('A key is a family of notes');
  await expect(task).toHaveAttribute('data-done', 'false');
  await expect(next).toHaveText('Skip');

  await page.getByTestId('key-play-scale').click();
  await expect(task).toHaveAttribute('data-done', 'true');
  await expect(page.getByTestId('guide-done')).toBeVisible();
  await next.click();

  await page.getByTestId('key-tonic').selectOption({ label: 'G' });
  await expect(task).toHaveAttribute('data-done', 'true');
  await next.click();
  await page.getByRole('button', { name: 'Play D', exact: true }).click();
  await expect(task).toHaveAttribute('data-done', 'true');
  await next.click();
  await page.getByTestId('key-relative').click();
  await expect(task).toHaveAttribute('data-done', 'true');
  await next.click();
  await page.getByTestId('circle-outer-2').click();
  await expect(task).toHaveAttribute('data-done', 'true');
  await next.click();
  await page.getByTestId('circle-outer-9').click();
  await expect(task).toHaveAttribute('data-done', 'true');
  await next.click();

  await expect(title).toHaveText('Which key is my song in?');
  await page.reload();
  await expect(title).toHaveText('Which key is my song in?');
  await next.click();
  await expect(title).toHaveText('You know your way round keys now');
  await expect(page.getByTestId('guide')).toContainText('6 of 7 tasks done');

  await page.getByTestId('guide-hide').click();
  await expect(page.getByTestId('guide')).toHaveCount(0);
  await page.getByTestId('guide-start').click();
  await page.getByTestId('guide-again').click();
  await expect(title).toHaveText('A key is a family of notes');
});

test('a new page opens at its top, going back returns to where you were', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.getByTestId('home-more').click();
  await page.getByTestId('tile-glossary.open').scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(200);
  await page.getByTestId('tile-glossary.open').click();
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
});
