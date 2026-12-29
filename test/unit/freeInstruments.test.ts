import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FontFile } from '@/plugins/builtin/soundfonts/fonts';
import { createFreeInstruments, freeList, KINDS } from '@/plugins/builtin/soundfonts/freeInstruments';
import de from '@/plugins/builtin/soundfonts/i18n/de.json';
import en from '@/plugins/builtin/soundfonts/i18n/en.json';
import { unzip } from '@/shared/zip';

afterEach(() => vi.unstubAllGlobals());

/** The free instruments on a device where files are kept in a list; `answer` is GitHub. */
function device(answer: (address: string, signal: AbortSignal) => Promise<Partial<Response>>) {
  const asked: string[] = [];
  vi.stubGlobal('fetch', (address: string, { signal }: { signal: AbortSignal }) => {
    asked.push(address);
    return answer(address, signal);
  });
  const files: FontFile[] = [];
  const added: File[] = [];
  const add = async (file: File, free?: string) => {
    added.push(file);
    files.push({ id: `font-${files.length}`, name: file.name, size: file.size, ...(free ? { free } : {}) });
    return files.at(-1)!.id;
  };
  const names = en.soundfonts.free.names as Record<string, string>;
  const i18n = { t: (key: string) => names[key.split('.').at(-1)!]! };
  const free = createFreeInstruments({ i18n } as never, { files: { value: files } as never, add }, 0);
  return { free, asked, added };
}
const ok = async (address: string) => ({ ok: true, blob: async () => new Blob([address]) });

describe('free instruments', () => {
  it('each has a name in both languages, a kind, a source and files', async () => {
    const { sources, instruments } = await freeList();
    const ids = instruments.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.keys(en.soundfonts.free.names)).toEqual(ids);
    expect(Object.keys(de.soundfonts.free.names)).toEqual(ids);
    for (const { kind, from, files, sfz, bytes } of instruments) {
      expect(KINDS).toContain(kind);
      expect(sources[from]?.sha).toMatch(/^[\da-f]{40}$/);
      expect(files.length).toBeGreaterThan(0);
      expect(files).not.toContain(sfz);
      expect(bytes).toBeLessThan(100e6);
    }
  });

  it('is fetched once, file by file, and kept under its name', async () => {
    const { free, asked, added } = device(ok);
    const { sources, instruments } = await freeList();
    const banjo = instruments.find((i) => i.id === 'banjo')!;
    const id = await free.get('banjo');
    expect(asked).toHaveLength(banjo.files.length + 1);
    expect(asked[0]).toBe(`https://raw.githubusercontent.com/${sources[banjo.from]!.repo}/${sources[banjo.from]!.sha}/ganjo.sfz`);
    expect(added[0]!.name).toBe('Guitar banjo.zip');
    const inside = await unzip(added[0]!);
    expect([...inside.keys()].sort()).toEqual(['Guitar banjo.sfz', ...banjo.files].sort());
    expect(free.loading.value).toBeUndefined();

    expect(await free.get('banjo')).toBe(id);
    expect(added).toHaveLength(1);
  });

  it('tries a file again, and says so when there is no connection', async () => {
    let failed = 0;
    const shaky = device((address) => (failed++ < 2 ? Promise.reject(new TypeError('offline')) : ok(address)));
    await shaky.free.get('xylophone');
    expect(shaky.added).toHaveLength(1);

    const off = device(async () => ({ ok: false, status: 429 }));
    await expect(off.free.get('xylophone')).rejects.toMatchObject({ code: 'soundfonts.notFetched', params: { name: 'Xylophone' } });
    expect(off.added).toEqual([]);
    expect(off.free.loading.value).toBeUndefined();
    await expect(off.free.get('kazoo')).rejects.toMatchObject({ code: 'soundfonts.unknown' });
  });

  it('can be stopped; only one at a time', async () => {
    const { free, added } = device(
      (_, signal) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')))),
    );
    const on = free.get('harp');
    await vi.waitFor(() => expect(free.loading.value?.id).toBe('harp'));
    await expect(free.get('flute')).rejects.toMatchObject({ code: 'soundfonts.busy' });
    free.stop();
    await expect(on).rejects.toMatchObject({ code: 'soundfonts.stopped' });
    expect(added).toEqual([]);
  });
});
