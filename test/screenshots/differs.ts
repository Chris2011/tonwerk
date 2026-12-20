import type { Page } from '@playwright/test';

/**
 * How many pixels of two PNGs are visibly different – all of them when the sizes are; compared in the page, whose canvas
 * reads PNGs. A step of a few shades (smoothed edges, a compression) is none.
 */
export function differs(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(
    async (pictures) => {
      const [one, two] = await Promise.all(
        pictures.map(async (base64) => {
          const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))]));
          const ctx = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!;
          ctx.drawImage(picture, 0, 0);
          return ctx.getImageData(0, 0, picture.width, picture.height);
        }),
      );
      if (one!.width !== two!.width || one!.height !== two!.height) {
        return Infinity;
      }
      let count = 0;
      for (let i = 0; i < one!.data.length; i += 4) {
        if ([0, 1, 2].some((c) => Math.abs(one!.data[i + c]! - two!.data[i + c]!) > 24)) {
          count++;
        }
      }
      return count;
    },
    [a.toString('base64'), b.toString('base64')],
  );
}
