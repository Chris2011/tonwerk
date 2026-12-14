/**
 * ZIP files without a library: written stored (uncompressed – recordings hardly shrink), read stored or deflated (the
 * browser's `DecompressionStream`). Entries are Blobs, so a file of recordings is never held in memory as one piece.
 */

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return c >>> 0;
});

function crc32(bytes: Uint8Array, crc = 0): number {
  let c = ~crc >>> 0;
  for (const byte of bytes) {
    c = CRC_TABLE[(c ^ byte) & 0xff]! ^ (c >>> 8);
  }
  return ~c >>> 0;
}

/** Reads a Blob a piece at a time, for the checksum of a large one. */
async function crcOf(data: Blob): Promise<number> {
  const PIECE = 8 << 20;
  let crc = 0;
  for (let at = 0; at < data.size; at += PIECE) {
    crc = crc32(new Uint8Array(await data.slice(at, at + PIECE).arrayBuffer()), crc);
  }
  return crc;
}

/** A ZIP of these files, stored. shortcut: no ZIP64, so no file or archive over 4 GB – far beyond a song. */
export async function zip(entries: readonly { name: string; data: Blob }[]): Promise<Blob> {
  const parts: BlobPart[] = [];
  const central: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const path = new TextEncoder().encode(name);
    const crc = await crcOf(data);
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true);
    head.setUint16(4, 20, true);
    head.setUint16(6, 0x0800, true); // names in UTF-8
    head.setUint32(14, crc, true);
    head.setUint32(18, data.size, true);
    head.setUint32(22, data.size, true);
    head.setUint16(26, path.length, true);
    parts.push(head.buffer, path, data);
    const entry = new DataView(new ArrayBuffer(46 + path.length));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, data.size, true);
    entry.setUint32(24, data.size, true);
    entry.setUint16(28, path.length, true);
    entry.setUint32(42, offset, true);
    new Uint8Array(entry.buffer).set(path, 46);
    central.push(new Uint8Array(entry.buffer));
    offset += 30 + path.length + data.size;
  }
  const size = central.reduce((sum, e) => sum + e.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}

/** The files of a ZIP by name, each read only when asked for. Throws `Error` when it is no ZIP or uses what is not read here. */
export async function unzip(file: Blob): Promise<Map<string, () => Promise<Blob>>> {
  const tail = new DataView(await file.slice(Math.max(0, file.size - 65_557)).arrayBuffer());
  let end = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) {
    throw new Error('Not a ZIP file');
  }
  const count = tail.getUint16(end + 10, true);
  const dirSize = tail.getUint32(end + 12, true);
  const dirAt = tail.getUint32(end + 16, true);
  const dir = new DataView(await file.slice(dirAt, dirAt + dirSize).arrayBuffer());
  const files = new Map<string, () => Promise<Blob>>();
  for (let i = 0, at = 0; i < count; i++) {
    if (dir.getUint32(at, true) !== 0x02014b50) {
      throw new Error('Broken ZIP directory');
    }
    const method = dir.getUint16(at + 10, true);
    const packed = dir.getUint32(at + 20, true);
    const nameLength = dir.getUint16(at + 28, true);
    const extra = dir.getUint16(at + 30, true) + dir.getUint16(at + 32, true);
    const local = dir.getUint32(at + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(dir.buffer, at + 46, nameLength));
    at += 46 + nameLength + extra;
    if (method !== 0 && method !== 8) {
      throw new Error(`ZIP method ${method} is not read here`);
    }
    files.set(name, async () => {
      const head = new DataView(await file.slice(local, local + 30).arrayBuffer());
      const start = local + 30 + head.getUint16(26, true) + head.getUint16(28, true);
      const data = file.slice(start, start + packed);
      return method === 0 ? data : new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    });
  }
  return files;
}
