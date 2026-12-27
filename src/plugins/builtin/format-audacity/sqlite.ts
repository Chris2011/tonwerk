/** Read at a time where a big value lies in one piece. */
const AHEAD = 1 << 20;
/** Pages of the trees kept in memory. */
const KEPT = 64;
/** SQLite's page types: a table's inner page and its leaf. */
const INNER = 5;
const LEAF = 13;

export type Value = null | number | string | Uint8Array<ArrayBuffer>;

/** A page, or what follows page 1's file header, read by offset. */
type Page = Uint8Array<ArrayBuffer>;
const viewOf = (bytes: Page) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** SQLite's variable-length integer: seven bits a byte, the ninth byte whole. */
function varint(bytes: Page, at: number): [value: number, next: number] {
  let value = 0n;
  for (let i = 0; i < 9; i++) {
    const byte = bytes[at + i];
    if (byte === undefined) {
      throw new RangeError('The file ends too early');
    }
    if (i === 8) {
      return [Number(BigInt.asIntN(64, (value << 8n) | BigInt(byte))), at + 9];
    }
    value = (value << 7n) | BigInt(byte & 127);
    if (byte < 128) {
      return [Number(value), at + i + 1];
    }
  }
  throw new RangeError('Not a number');
}

/** The columns of a record. */
function columns(record: Page, text: TextDecoder): Value[] {
  const view = viewOf(record);
  const [headerEnd, first] = varint(record, 0);
  const values: Value[] = [];
  let at = headerEnd;
  for (let head = first; head < headerEnd;) {
    const [type, next] = varint(record, head);
    head = next;
    if (type >= 12) {
      const length = Math.floor((type - 12) / 2);
      if (at + length > record.length) {
        throw new RangeError('A value longer than its row');
      }
      const bytes = record.subarray(at, at + length);
      values.push(type % 2 ? text.decode(bytes) : bytes);
      at += length;
    } else if (type === 7) {
      values.push(view.getFloat64(at));
      at += 8;
    } else if (type === 0 || type >= 8) {
      values.push(type === 0 ? null : type - 8);
    } else {
      const size = [1, 2, 3, 4, 6, 8][type - 1]!;
      let value = BigInt(view.getInt8(at));
      for (let i = 1; i < size; i++) {
        value = (value << 8n) | BigInt(view.getUint8(at + i));
      }
      values.push(Number(value));
      at += size;
    }
  }
  return values;
}

/** Reads rows of an SQLite database by their number, page by page: the file may be larger than the memory. */
export interface Database {
  /** Bytes 68–71 of the file: which program's file it is. */
  application: string;
  tables: ReadonlyMap<string, number>;
  /** The columns of the row with this id – null in the place of an id column; undefined when there is none. */
  row(table: string, id: number): Promise<Value[] | undefined>;
}

/**
 * Opens a database for reading. Written after SQLite's published file format. Only the file itself is read: what a
 * program that still has it open keeps in a `-wal` file beside it is missing. Throws a `RangeError` when it is broken.
 */
export async function openDatabase(file: Blob): Promise<Database> {
  const bytes = async (from: number, to: number): Promise<Page> => new Uint8Array(await file.slice(from, to).arrayBuffer());
  const header = await bytes(0, 100);
  if (header.length < 100 || new TextDecoder('latin1').decode(header.subarray(0, 15)) !== 'SQLite format 3') {
    throw new RangeError('Not an SQLite database');
  }
  const head = viewOf(header);
  const pageSize = head.getUint16(16) === 1 ? 65_536 : head.getUint16(16);
  const usable = pageSize - header[20]!;
  const text = new TextDecoder(['', 'utf-8', 'utf-16le', 'utf-16be'][head.getUint32(56)] || 'utf-8');
  if (pageSize < 512 || usable < 480) {
    throw new RangeError('A page size that does not exist');
  }

  const pages = new Map<number, Page>();
  async function page(number: number): Promise<Page> {
    const known = pages.get(number);
    const read = known ?? (await bytes((number - 1) * pageSize, number * pageSize));
    if (number < 1 || read.length < pageSize) {
      throw new RangeError(`There is no page ${number}`);
    }
    pages.delete(number);
    pages.set(number, read);
    if (pages.size > KEPT) {
      pages.delete(pages.keys().next().value!);
    }
    return read;
  }

  /** The whole record of a cell that begins at `at`: its first part there, the rest on a chain of pages. */
  async function record(leaf: Page, at: number, size: number): Promise<Page> {
    if (size > file.size) {
      throw new RangeError('A row longer than the file');
    }
    const most = usable - 35;
    const least = Math.floor(((usable - 12) * 32) / 255) - 23;
    const some = least + ((size - least) % (usable - 4));
    const local = size <= most ? size : some <= most ? some : least;
    if (local === size) {
      return leaf.subarray(at, at + size);
    }
    const whole = new Uint8Array(size);
    whole.set(leaf.subarray(at, at + local));
    let next = viewOf(leaf).getUint32(at + local);
    // the pages of a chain mostly follow each other: many are read at once
    let ahead: Page = new Uint8Array(0);
    let from = 0;
    for (let filled = local; filled < size;) {
      const start = (next - 1) * pageSize;
      if (!(start >= from && start + usable <= from + ahead.length)) {
        from = start;
        ahead = next ? await bytes(start, start + Math.max(pageSize, Math.min(AHEAD, size - filled + pageSize))) : ahead;
      }
      const part = ahead.subarray(start - from, start - from + usable);
      if (!next || part.length < usable) {
        throw new RangeError('A row is cut off');
      }
      whole.set(part.subarray(4, 4 + Math.min(usable - 4, size - filled)), filled);
      filled += usable - 4;
      next = viewOf(part).getUint32(0);
    }
    return whole;
  }

  /** The cells of a tree page: how many, and where one begins. */
  function cells(tree: Page, number: number) {
    const at = number === 1 ? 100 : 0;
    const view = viewOf(tree);
    const type = tree[at]!;
    if (type !== INNER && type !== LEAF) {
      throw new RangeError(`Page ${number} is not of a table`);
    }
    const inner = type === INNER;
    const places = at + (inner ? 12 : 8);
    return {
      inner,
      count: view.getUint16(at + 3),
      cell: (i: number) => view.getUint16(places + 2 * i),
      last: () => view.getUint32(at + 8),
      view,
    };
  }

  async function find(root: number, id: number): Promise<Value[] | undefined> {
    let number = root;
    for (let depth = 0; depth < 20; depth++) {
      const tree = await page(number);
      const { inner, count, cell, last, view } = cells(tree, number);
      /** The number of the row a cell is for, and where what follows it begins. */
      const key = (i: number) => varint(tree, inner ? cell(i) + 4 : varint(tree, cell(i))[1]);
      let [low, high] = [0, count];
      while (low < high) {
        const middle = (low + high) >> 1;
        [low, high] = key(middle)[0] < id ? [middle + 1, high] : [low, middle];
      }
      if (!inner) {
        const [found, start] = low < count ? key(low) : [];
        return found === id ? columns(await record(tree, start!, varint(tree, cell(low))[0]), text) : undefined;
      }
      number = low < count ? view.getUint32(cell(low)) : last();
    }
    throw new RangeError('The table goes round in circles');
  }

  const tables = new Map<string, number>();
  async function list(number: number, depth = 0): Promise<void> {
    const tree = await page(number);
    const { inner, count, cell, last, view } = cells(tree, number);
    if (depth > 5) {
      throw new RangeError('The table goes round in circles');
    }
    for (let i = 0; i < count; i++) {
      if (inner) {
        await list(view.getUint32(cell(i)), depth + 1);
      } else {
        const [size, next] = varint(tree, cell(i));
        const [type, name, , root] = columns(await record(tree, varint(tree, next)[1], size), text);
        if (type === 'table') {
          tables.set(String(name), Number(root));
        }
      }
    }
    if (inner) {
      await list(last(), depth + 1);
    }
  }
  await list(1);

  return {
    application: new TextDecoder('latin1').decode(header.subarray(68, 72)),
    tables,
    row: async (table, id) => (tables.has(table) ? find(tables.get(table)!, id) : undefined),
  };
}
