import type { Page } from '@playwright/test';

/**
 * What is on the disk under a key: a setting of the app, or with `[plugin id, key]` one of a plugin. A page loaded anew
 * before it is there starts with the old one – on a busy CI runner that takes a second.
 */
export const stored = (page: Page, key: string | [plugin: string, key: string]): Promise<unknown> =>
  page.evaluate(
    (k) =>
      new Promise((resolve, reject) => {
        const opening = indexedDB.open('tonwerk');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const table = typeof k === 'string' ? 'settings' : 'pluginData';
          const asked = opening.result.transaction(table).objectStore(table).get(k);
          asked.onsuccess = () => {
            opening.result.close();
            resolve(asked.result?.value);
          };
        };
      }),
    key,
  );
