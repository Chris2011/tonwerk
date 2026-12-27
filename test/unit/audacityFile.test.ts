import { describe, expect, it } from 'vitest';
import { aup, FLOAT, records, type Xml } from '../fixtures/audacity';
import { readDocument } from '@/plugins/builtin/format-audacity/document';
import { openDatabase } from '@/plugins/builtin/format-audacity/sqlite';

const ramp = (length: number, from = 0) => Array.from({ length }, (_, i) => ((from + i) % 1024) / 2048);
const project: Xml = ['project', { version: '1.3.0' }];

describe('the database', () => {
  it.each([512, 4096, 65_536])('finds every row in pages of %i bytes, small and large', async (pageSize) => {
    const blocks = Array.from({ length: 700 }, (_, i) => ({ id: i * 3 + 1, samples: ramp(i % 50 ? 20 : 30_000, i) }));
    const db = await openDatabase(new Blob([aup(project, blocks, { pageSize })]));
    expect(db.application).toBe('AUDY');
    expect([...db.tables.keys()]).toEqual(expect.arrayContaining(['project', 'autosave', 'sampleblocks']));
    for (const i of [0, 1, 50, 349, 650, 699]) {
      const row = (await db.row('sampleblocks', i * 3 + 1))!;
      expect(row.slice(0, 5)).toEqual([null, FLOAT, -0.5, 0.5, 0.25]);
      const samples = row[7] as Uint8Array<ArrayBuffer>;
      expect([...new Float32Array(samples.slice().buffer)]).toEqual([...Float32Array.from(blocks[i]!.samples)]);
    }
    expect(await db.row('sampleblocks', 2)).toBeUndefined();
    expect(await db.row('sampleblocks', 9999)).toBeUndefined();
    expect(await db.row('nothing', 1)).toBeUndefined();
  });

  it('refuses what is no database', async () => {
    await expect(openDatabase(new Blob(['RIFF']))).rejects.toThrow(RangeError);
  });
});

describe('the document', () => {
  it.each([1, 2, 4] as const)('is read with characters of %i bytes', (wide) => {
    const xml: Xml = ['project', { title: 'Größe 🎸', n: -5, on: true, at: 0.25, big: { long: -(2 ** 40) } }, [['a'], ['b', { x: 1 }]]];
    const { dict, doc } = records(xml, wide);
    expect(readDocument(dict, doc)).toEqual({
      name: 'project',
      attributes: { title: 'Größe 🎸', n: -5, on: true, at: 0.25, big: -(2 ** 40) },
      children: [
        { name: 'a', attributes: {}, children: [] },
        { name: 'b', attributes: { x: 1 }, children: [] },
      ],
    });
    expect(() => readDocument(dict, doc.subarray(0, doc.length - 4))).toThrow(RangeError);
  });
});
