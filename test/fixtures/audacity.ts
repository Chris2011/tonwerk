import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type * as Sqlite from 'node:sqlite';

/**
 * Writes projects in the shape Audacity 3 and 4 save them, with SQLite itself – not saved by Audacity. An element is
 * `[name, attributes, children]`; a whole number is written as a 32-bit one, `{ long: n }` as a 64-bit one.
 */
export type Xml = [
  name: string,
  attributes?: Record<string, string | number | boolean | { long: number } | { double: number }>,
  children?: Xml[],
];

export const INT16 = 0x0002_0001;
export const INT24 = 0x0004_0001;
export const FLOAT = 0x0004_000f;

/** The document as Audacity's numbered records; `wide` is the size of a character: 2 on Windows, 4 elsewhere. */
export function records(root: Xml, wide: 1 | 2 | 4 = 2): { dict: Buffer; doc: Buffer } {
  const ids = new Map<string, number>();
  const text = (s: string) =>
    wide === 1
      ? Buffer.from(s)
      : wide === 2
        ? Buffer.from(s, 'utf16le')
        : Buffer.concat([...s].map((c) => number(4, (b) => b.writeUInt32LE(c.codePointAt(0)!))));
  const number = (size: number, write: (b: Buffer) => void) => {
    const buffer = Buffer.alloc(size);
    write(buffer);
    return buffer;
  };
  const u16 = (n: number) => number(2, (b) => b.writeUInt16LE(n));
  const i32 = (n: number) => number(4, (b) => b.writeInt32LE(n));
  const names: Buffer[] = [Buffer.from([0, wide])];
  const id = (name: string) => {
    if (!ids.has(name)) {
      ids.set(name, ids.size);
      names.push(Buffer.from([15]), u16(ids.size - 1), u16(text(name).length), text(name));
    }
    return u16(ids.get(name)!);
  };
  const doc: Buffer[] = [Buffer.from([12]), i32(text('<?xml ?>').length), text('<?xml ?>')];
  const add = (kind: number, ...parts: Buffer[]) => doc.push(Buffer.from([kind]), ...parts);
  const double = (n: number) => Buffer.concat([number(8, (b) => b.writeDoubleLE(n)), i32(8)]);
  const write = ([name, attributes = {}, children = []]: Xml) => {
    add(1, id(name));
    for (const [key, value] of Object.entries(attributes)) {
      if (typeof value === 'string') {
        add(3, id(key), i32(text(value).length), text(value));
      } else if (typeof value === 'boolean') {
        add(5, id(key), Buffer.from([value ? 1 : 0]));
      } else if (typeof value === 'object') {
        if ('long' in value) {
          add(
            7,
            id(key),
            number(8, (b) => b.writeBigInt64LE(BigInt(value.long))),
          );
        } else {
          add(10, id(key), double(value.double));
        }
      } else if (Number.isInteger(value)) {
        add(4, id(key), i32(value));
      } else {
        add(10, id(key), double(value));
      }
    }
    children.forEach(write);
    add(2, id(name));
  };
  write(root);
  return { dict: Buffer.concat(names), doc: Buffer.concat(doc) };
}

export function bytesOf(samples: readonly number[] | Float32Array, format = FLOAT): Buffer {
  const size = format >>> 16;
  const bytes = Buffer.alloc(samples.length * size);
  samples.forEach((v: number, i: number) => {
    if (format === FLOAT) {
      bytes.writeFloatLE(v, i * 4);
    } else if (format === INT24) {
      bytes.writeInt32LE(Math.round(v * 0x80_0000), i * 4);
    } else {
      bytes.writeInt16LE(Math.round(v * 0x8000), i * 2);
    }
  });
  return bytes;
}

export interface Block {
  id: number;
  samples: readonly number[] | Float32Array;
  format?: number;
}

/** A project file. `autosave`: what was not saved before a crash. */
export function aup(
  root: Xml | undefined,
  blocks: readonly Block[],
  { pageSize = 65_536, wide = 2 as 1 | 2 | 4, autosave = undefined as Xml | undefined } = {},
): Buffer<ArrayBuffer> {
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite') as typeof Sqlite;
  const folder = mkdtempSync(join(tmpdir(), 'aup-'));
  const path = join(folder, 'project.aup3');
  try {
    const db = new DatabaseSync(path);
    db.exec(`PRAGMA page_size = ${pageSize}; PRAGMA application_id = ${0x4155_4459}; PRAGMA user_version = ${0x0301_0000};
      CREATE TABLE project (id INTEGER PRIMARY KEY, dict BLOB, doc BLOB);
      CREATE TABLE autosave (id INTEGER PRIMARY KEY, dict BLOB, doc BLOB);
      CREATE TABLE sampleblocks (blockid INTEGER PRIMARY KEY AUTOINCREMENT, sampleformat INTEGER, summin REAL, summax REAL,
        sumrms REAL, summary256 BLOB, summary64k BLOB, samples BLOB);
      BEGIN;`);
    for (const [table, xml] of [
      ['project', root],
      ['autosave', autosave],
    ] as const) {
      if (xml) {
        const { dict, doc } = records(xml, wide);
        db.prepare(`INSERT INTO ${table} VALUES (1, ?, ?)`).run(dict, doc);
      }
    }
    const insert = db.prepare('INSERT INTO sampleblocks VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    for (const { id, samples, format = FLOAT } of blocks) {
      const frames = 256 * Math.ceil(samples.length / 65_536);
      insert.run(id, format, -0.5, 0.5, 0.25, Buffer.alloc(frames * 12), Buffer.alloc((frames / 256) * 12), bytesOf(samples, format));
    }
    db.exec('COMMIT');
    db.close();
    return Buffer.from(new Uint8Array(readFileSync(path)));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** The sequence of one channel. */
export const sequence = (blocks: readonly { start: number; id: number }[], length: number): Xml => [
  'sequence',
  { maxsamples: 262_144, sampleformat: FLOAT, numsamples: { long: length } },
  blocks.map(({ start, id }) => ['waveblock', { start: { long: start }, blockid: { long: id } }]),
];

/** A sound file of an older project, its samples after a summary; `big`: written on an old Mac. */
export function au(samples: readonly number[] | Float32Array, { kind = 6 as 3 | 4 | 6, big = false } = {}): Uint8Array<ArrayBuffer> {
  const [from, size] = [100, { 3: 2, 4: 3, 6: 4 }[kind]];
  const view = new DataView(new ArrayBuffer(from + samples.length * size));
  [0x2e73_6e64, from, 0xffff_ffff, kind, 8000, 1].forEach((v, i) => view.setUint32(i * 4, v, !big));
  samples.forEach((v: number, i: number) => {
    const at = from + i * size;
    if (kind === 6) {
      view.setFloat32(at, v, !big);
    } else if (kind === 3) {
      view.setInt16(at, Math.round(v * 0x8000), !big);
    } else {
      const whole = Math.round(v * 0x80_0000);
      [16, 8, 0].forEach((shift, b) => view.setUint8(at + (big ? b : 2 - b), whole >> shift));
    }
  });
  return new Uint8Array(view.buffer);
}

/** An older project of one track (`.aup`), as Audacity 2 writes it; `blocks` is what its `waveblock`s hold. */
export const oldAup = (blocks: readonly { start: number; xml: string }[], length: number, folder = 'Old_data', track = '') =>
  `<?xml version="1.0" standalone="no" ?>
<!DOCTYPE project PUBLIC "-//audacityproject-1.3.0//DTD//EN" "http://audacity.sourceforge.net/xml/audacityproject-1.3.0.dtd" >
<project xmlns="http://audacity.sourceforge.net/xml/" projname="${folder}" version="1.3.0" audacityversion="2.4.2" rate="8000.0">
  <tags/>
  <wavetrack name="Voice" channel="2" linked="0" mute="0" solo="0" rate="8000" gain="1.0" pan="0.0">
    <waveclip offset="0.00000000">
      <sequence maxsamples="262144" sampleformat="262159" numsamples="${length}">
        ${blocks.map(({ start, xml }) => `<waveblock start="${start}">${xml}</waveblock>`).join('')}
      </sequence>
      <envelope numpoints="0"/>
    </waveclip>
  </wavetrack>${track}
</project>`;
