import { afterEach, expect, it, vi } from 'vitest';
import { printPage } from '@/shared/printPage';

afterEach(() => vi.unstubAllGlobals());

it('prints a sheet made for it under its own name, and leaves nothing behind', () => {
  document.title = 'Tonwerk';
  const sheet = document.createElement('div');
  const print = vi.fn(() => {
    expect(document.title).toBe('Ode to Joy - Beethoven');
    expect(document.querySelector('[data-print]')).toBe(sheet);
  });
  vi.stubGlobal('print', print);
  printPage('Ode to Joy - Beethoven', sheet);
  expect(print).toHaveBeenCalledOnce();
  // still there while the print window is open
  expect(sheet.isConnected).toBe(true);
  window.dispatchEvent(new Event('afterprint'));
  expect(sheet.isConnected).toBe(false);
  expect(document.title).toBe('Tonwerk');
});
