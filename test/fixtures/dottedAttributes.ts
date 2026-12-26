import { afterAll, beforeAll, vi } from 'vitest';

const undotted = (name: string) => name.replace(/\./g, '_dot_');

/**
 * happy-dom 21 refuses attribute names with a dot (`meter.count` of MEI), which XML allows and every browser reads: in a
 * test file that calls this they are parsed, and asked for, under another name. The browser tests use the real parser.
 */
export function withDottedAttributes(): void {
  beforeAll(() => {
    const Parser = globalThis.DOMParser;
    vi.stubGlobal(
      'DOMParser',
      class {
        parseFromString(text: string, type: DOMParserSupportedType) {
          return new Parser().parseFromString(
            text.replace(/<[a-zA-Z][^>]*>/g, (tag) => tag.replace(/([\w:]+(?:\.[\w]+)+)(?==")/g, undotted)),
            type,
          );
        }
      },
    );
    for (const method of ['getAttribute', 'hasAttribute'] as const) {
      const real = Element.prototype[method] as (name: string) => never;
      vi.spyOn(Element.prototype, method).mockImplementation(function (this: Element, name: string) {
        return real.call(this, undotted(name));
      });
    }
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
}
