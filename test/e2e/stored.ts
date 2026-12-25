import type { Page } from '@playwright/test';

/** A setting as it is on the disk: a page loaded anew before it is there would start with the old one. */
export const storedSetting = (page: Page, key: string): Promise<unknown> =>
  page.evaluate(
    (k) =>
      new Promise((resolve, reject) => {
        const opening = indexedDB.open('tonwerk');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const asked = opening.result.transaction('settings').objectStore('settings').get(k);
          asked.onsuccess = () => {
            opening.result.close();
            resolve(asked.result?.value);
          };
        };
      }),
    key,
  );
