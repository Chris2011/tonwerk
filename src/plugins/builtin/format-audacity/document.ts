export type Attribute = string | number | boolean;

/** An element of the project's document. */
export interface Element {
  name: string;
  attributes: Record<string, Attribute>;
  children: Element[];
}

/** What a record of the document is; the numbers are Audacity's. */
const KIND = {
  charSize: 0,
  start: 1,
  end: 2,
  string: 3,
  int: 4,
  bool: 5,
  long: 6,
  longLong: 7,
  size: 8,
  float: 9,
  double: 10,
  data: 11,
  raw: 12,
  push: 13,
  pop: 14,
  name: 15,
  /** Since Audacity 4. */
  blob: 16,
} as const;

/**
 * The document of an Audacity 3 or 4 project: XML written as numbered records, first the names (`dict`), then what
 * uses them (`doc`). Returns its outermost element; throws a `RangeError` when it is broken.
 */
export function readDocument(dict: Uint8Array, doc: Uint8Array): Element {
  const bytes = new Uint8Array(dict.length + doc.length);
  bytes.set(dict);
  bytes.set(doc, dict.length);
  const view = new DataView(bytes.buffer);
  let at = 0;
  const take = (count: number): number => {
    if (count < 0 || at + count > bytes.length) {
      throw new RangeError('The document ends too early');
    }
    at += count;
    return at - count;
  };
  let charSize = 1;
  const text = (length: number): string => {
    const part = bytes.subarray(take(length), at);
    if (charSize === 4) {
      const wide = new DataView(part.buffer, part.byteOffset, part.length);
      return Array.from({ length: length >> 2 }, (_, i) => String.fromCodePoint(wide.getUint32(i * 4, true))).join('');
    }
    return new TextDecoder(charSize === 2 ? 'utf-16le' : 'utf-8').decode(part);
  };
  const int32 = () => view.getInt32(take(4), true);

  let names = new Map<number, string>();
  const outer: Map<number, string>[] = [];
  const name = (): string => {
    const known = names.get(view.getUint16(take(2), true));
    if (known === undefined) {
      throw new RangeError('A name that was never given');
    }
    return known;
  };

  const top: Element = { name: '', attributes: {}, children: [] };
  const open = [top];
  const set = (value: () => Attribute) => {
    // The name comes before the value. Written twice, the last one counts: the `gain` of a track's picture, then its own.
    const key = name();
    open.at(-1)!.attributes[key] = value();
  };
  while (at < bytes.length) {
    const kind = bytes[take(1)]!;
    switch (kind) {
      case KIND.charSize:
        charSize = bytes[take(1)]!;
        break;
      case KIND.name: {
        const id = view.getUint16(take(2), true);
        names.set(id, text(view.getUint16(take(2), true)));
        break;
      }
      case KIND.start: {
        const element: Element = { name: name(), attributes: {}, children: [] };
        open.at(-1)!.children.push(element);
        open.push(element);
        break;
      }
      case KIND.end:
        name();
        if (open.length < 2) {
          throw new RangeError('An element ends that never began');
        }
        open.pop();
        break;
      case KIND.string:
        set(() => text(int32()));
        break;
      case KIND.int:
      case KIND.long:
        set(int32);
        break;
      case KIND.bool:
        set(() => bytes[take(1)] !== 0);
        break;
      case KIND.longLong:
        set(() => Number(view.getBigInt64(take(8), true)));
        break;
      case KIND.size:
        set(() => view.getUint32(take(4), true));
        break;
      // after both the number of digits to show
      case KIND.float:
        set(() => view.getFloat32(take(8), true));
        break;
      case KIND.double:
        set(() => view.getFloat64(take(12), true));
        break;
      case KIND.blob:
        name();
        take(int32());
        break;
      case KIND.data:
      case KIND.raw:
        take(int32());
        break;
      case KIND.push:
        outer.push(names);
        names = new Map();
        break;
      case KIND.pop:
        names = outer.pop() ?? names;
        break;
      default:
        throw new RangeError(`An unknown record (${kind})`);
    }
  }
  const [root] = top.children;
  if (!root || open.length > 1) {
    throw new RangeError('The document is cut off');
  }
  return root;
}
