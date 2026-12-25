/** Paper of A4 and Letter less the margins (`@page` in styles.css): how wide a page made for print is. */
export const PRINT_WIDTH = '186mm';

/**
 * Opens the browser's print window, where it can also be saved as a PDF called `title`. Prints the page that is open,
 * without header and menus – or only `sheet`, an element made for it that is taken away again afterwards.
 */
export function printPage(title: string, sheet?: HTMLElement): void {
  const before = document.title;
  document.title = title;
  if (sheet) {
    sheet.dataset.print = '';
    document.body.append(sheet);
  }
  // not right after print(): Safari goes on while its window is open
  window.addEventListener(
    'afterprint',
    () => {
      document.title = before;
      sheet?.remove();
    },
    { once: true },
  );
  window.print();
}
