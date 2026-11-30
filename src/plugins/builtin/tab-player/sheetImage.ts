/** Taller sheets are cut here – an endless song would make an image no program can take. */
export const MAX_HEIGHT = 4096;

/** The music font as a data URL, loaded once: an SVG drawn as an image may not fetch anything itself. */
let fontData: Promise<string> | undefined;
function musicFont(url: string): Promise<string> {
  fontData ??= fetch(url)
    .then((response) => response.blob())
    .then(
      (blob) =>
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        }),
    );
  fontData.catch(() => (fontData = undefined));
  return fontData;
}

function draw(svg: SVGSVGElement, style: string): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const { width, height } = svg.getBoundingClientRect();
  copy.setAttribute('width', String(width));
  copy.setAttribute('height', String(height));
  const sheetStyle = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  sheetStyle.textContent = style;
  copy.prepend(sheetStyle);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  return image.decode().then(() => image);
}

/**
 * The rendered sheet as a PNG, as it looks: alphaTab draws it as SVG parts with its music symbols as text in the
 * Bravura web font (class `at`), so each part is drawn onto a canvas with that font embedded. Black on white, like the
 * sheet on screen; parts alphaTab has not drawn yet (further down, drawn when scrolled to) stay white.
 */
export async function sheetToPng(sheet: HTMLElement, fontUrl: string): Promise<Blob> {
  const surface = sheet.querySelector<HTMLElement>('.at-surface') ?? sheet;
  const box = surface.getBoundingClientRect();
  const width = Math.max(1, Math.ceil(surface.scrollWidth || box.width));
  const height = Math.max(1, Math.min(MAX_HEIGHT, Math.ceil(surface.scrollHeight || box.height)));
  const glyph = surface.querySelector('.at');
  const fontSize = glyph ? getComputedStyle(glyph).fontSize : '34px';
  const style = `@font-face { font-family: 'alphaTab'; src: url(${await musicFont(fontUrl)}) format('woff2'); }
    .at { font-family: 'alphaTab'; font-size: ${fontSize}; font-style: normal; font-weight: normal; line-height: 1; }`;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  for (const svg of surface.querySelectorAll('svg')) {
    const part = svg.getBoundingClientRect();
    const x = part.left - box.left;
    const y = part.top - box.top;
    if (y < height && part.width > 0 && part.height > 0) {
      context.drawImage(await draw(svg, style), x, y);
    }
  }
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No image'))), 'image/png'));
}
