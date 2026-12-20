import type { Locator } from '@playwright/test';

/**
 * Where something is, for the bare mouse (a drag, a place on the ruler): it does not scroll by itself as `click` does.
 * In the middle of the window, so neither the header nor a message at the bottom lies over it.
 */
export async function boxOf(target: Locator) {
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  return (await target.boundingBox())!;
}
