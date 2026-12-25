import { describe, expect, it, vi } from 'vitest';
import { createAudioStore } from '@/audio/store/audioStore';
import type { AudioFiles } from '@/audio/store/opfsFiles';
import { FRAMES_PER_PEAK, PeakBuilder } from '@/audio/store/peaks';
import { formatOf, HEADER_BYTES, wavHeader } from '@/audio/store/wav';
import { AppError } from '@/shared/errors';

const DAY = 86_400_000;

/** A disk in memory; `room`: how many bytes fit on it. */
function disk({ room = Infinity, available = true } = {}) {
  const content = new Map<string, { data: Uint8Array<ArrayBuffer>; changed: number }>();
  const fileOf = (name: string) => {
    const { data, changed } = content.get(name)!;
    return new File([data], name, { lastModified: changed });
  };
  const files: AudioFiles = {
    available: async () => available,
    async open(name) {
      content.set(name, { data: new Uint8Array(0), changed: 0 });
      return {
        async write(buffer, at) {
          const { data } = content.get(name)!;
          const start = at ?? data.length;
          const used = [...content.values()].reduce((sum, f) => sum + f.data.length, 0);
          if (used - data.length + Math.max(data.length, start + buffer.byteLength) > room) {
            throw new AppError('audio.full', 'full');
          }
          const next = new Uint8Array(Math.max(data.length, start + buffer.byteLength));
          next.set(data);
          next.set(new Uint8Array(buffer), start);
          content.set(name, { data: next, changed: 0 });
        },
        close: async () => {},
      };
    },
    read: async (name) => (content.has(name) ? fileOf(name) : undefined),
    list: async () => [...content.keys()].map(fileOf),
    remove: async (name) => void content.delete(name),
  };
  return { files, content, age: (name: string, changed: number) => (content.get(name)!.changed = changed) };
}

const RATE = 1000;
const ramp = (frames: number, from = 0) => Float32Array.from({ length: frames }, (_, i) => (from + i) / 10_000);
/** Writes samples in blocks of 128, as the recorder does. */
function feed(writer: { write(channels: Float32Array[]): void }, channels: Float32Array[]) {
  for (let at = 0; at < channels[0]!.length; at += 128) {
    writer.write(channels.map((c) => c.subarray(at, at + 128)));
  }
}

describe('audio store', () => {
  it('keeps a stereo recording sample for sample, and reads any part of it', async () => {
    const { files, content } = disk();
    const store = createAudioStore(files);
    const writer = await store.create({ sampleRate: RATE, channels: 2 });
    const [left, right] = [ramp(2500), ramp(2500, 5000)];
    feed(writer, [left, right]);
    const source = await writer.finish();
    expect(source).toEqual({ id: writer.id, sampleRate: RATE, channels: 2, frames: 2500 });
    expect(await store.read(source.id, 0, 2500)).toEqual([left, right]);
    expect(await store.read(source.id, 1000, 3)).toEqual([left.slice(1000, 1003), right.slice(1000, 1003)]);
    expect((await store.read(source.id, 2490, 100))[0]).toHaveLength(10); // the end
    expect((await store.read(source.id, 9999, 5))[0]).toHaveLength(0);
    // a WAV file any program opens: its header says how long it is
    const header = content.get(`${source.id}.wav`)!.data.slice(0, HEADER_BYTES).buffer;
    expect(new DataView(header).getUint32(40, true)).toBe(2500 * 2 * 4);
  });

  it('writes while it records: after a crash all but the last second is there', async () => {
    const { files } = disk();
    const writer = await createAudioStore(files).create({ sampleRate: RATE, channels: 1 });
    feed(writer, [ramp(3700)]);
    await vi.waitFor(async () => expect((await files.read(`${writer.id}.wav`))!.size).toBe(HEADER_BYTES + 3000 * 4));
    // the app is gone; a new one starts
    const store = createAudioStore(files);
    expect((await store.info(writer.id)).frames).toBe(3000);
    expect((await store.read(writer.id, 0, 5000))[0]).toEqual(ramp(3000));
    expect(await store.peaks(writer.id)).toHaveLength(Math.ceil(3000 / FRAMES_PER_PEAK) * 2);
  });

  it('a full disk is said once, and what fitted stays playable', async () => {
    const { files } = disk({ room: HEADER_BYTES + 2500 * 4 });
    const store = createAudioStore(files);
    const onError = vi.fn<(error: AppError) => void>();
    const writer = await store.create({ sampleRate: RATE, channels: 1 }, onError);
    feed(writer, [ramp(6000)]);
    const source = await writer.finish();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0]![0].code).toBe('audio.full');
    expect(source.frames).toBe(2000);
    expect((await store.read(source.id, 0, 9999))[0]).toEqual(ramp(2000));
  });

  it('throws a recording away, and says so when there is nowhere to keep one', async () => {
    const { files, content } = disk();
    const store = createAudioStore(files);
    const writer = await store.create({ sampleRate: RATE, channels: 1 });
    feed(writer, [ramp(1500)]);
    await writer.discard();
    expect(content.size).toBe(0);
    await expect(store.info(writer.id)).rejects.toMatchObject({ code: 'audio.notFound' });
    const nowhere = createAudioStore(disk({ available: false }).files);
    await expect(nowhere.create({ sampleRate: RATE, channels: 1 })).rejects.toMatchObject({ code: 'audio.noStorage' });
  });

  it('hands out a stored file, and takes one back under its id – only its own kind, under a plain name', async () => {
    const { files } = disk();
    const store = createAudioStore(files);
    const writer = await store.create({ sampleRate: RATE, channels: 1 }, undefined, 'rec-1');
    feed(writer, [ramp(300)]);
    await writer.finish();
    const file = await store.file('rec-1');
    const other = createAudioStore(disk().files);
    await other.put('rec-1', file);
    expect(await other.read('rec-1', 0, 300)).toEqual([ramp(300)]);
    await expect(other.put('../x', file)).rejects.toMatchObject({ code: 'audio.invalid' });
    await expect(other.put('x', new Blob(['not a wav']))).rejects.toMatchObject({ code: 'audio.invalid' });
  });

  it('makes a copy at another rate once, however many clips ask for it at the same time', async () => {
    const { files } = disk();
    const open = vi.spyOn(files, 'open');
    const store = createAudioStore(files);
    const writer = await store.create({ sampleRate: RATE, channels: 1 });
    feed(writer, [ramp(500)]);
    const { id } = await writer.finish();
    const startRendering = vi.fn(async () => ({ getChannelData: () => ramp(1000) }));
    vi.stubGlobal(
      'OfflineAudioContext',
      vi.fn(function () {
        const node = { connect: vi.fn(), start: vi.fn() };
        return { createBuffer: () => ({ copyToChannel: vi.fn() }), createBufferSource: () => node, startRendering };
      }),
    );
    const copies = await Promise.all([1, 2, 3].map(() => store.atRate(id, 2 * RATE)));
    vi.unstubAllGlobals();
    expect(copies.map((c) => c.frames)).toEqual([1000, 1000, 1000]);
    expect(startRendering).toHaveBeenCalledTimes(1);
    expect(open.mock.calls.filter(([name]) => name === `${id}@${2 * RATE}.wav`)).toHaveLength(1);
    // there now: not made again
    await store.atRate(id, 2 * RATE);
    expect(startRendering).toHaveBeenCalledTimes(1);
  });

  it('clears what nothing uses – but not before it is a week old', async () => {
    const { files, content, age } = disk();
    const store = createAudioStore(files);
    const [used, young, old] = await Promise.all(
      Array.from({ length: 3 }, async () => {
        const writer = await store.create({ sampleRate: RATE, channels: 1 });
        feed(writer, [ramp(500)]);
        return (await writer.finish()).id;
      }),
    );
    for (const name of content.keys()) {
      age(name, name.startsWith(young!) ? 10 * DAY : DAY);
    }
    await store.clean((id) => id === used, 14 * DAY);
    expect([...content.keys()].sort()).toEqual([`${used}.wav`, `${used}.peaks`, `${young}.wav`, `${young}.peaks`].sort());
    expect(content.has(`${old}.wav`)).toBe(false);
  });
});

describe('waveform', () => {
  it('holds the lowest and highest sample of each stretch, over all channels and blocks', () => {
    const left = new Float32Array(FRAMES_PER_PEAK + 10);
    const right = new Float32Array(FRAMES_PER_PEAK + 10);
    left[3] = -0.5;
    right[200] = 1.5; // too loud: cut at full scale
    right[FRAMES_PER_PEAK + 5] = 0.25;
    const builder = new PeakBuilder();
    for (let at = 0; at < left.length; at += 100) {
      builder.add([left.subarray(at, at + 100), right.subarray(at, at + 100)]);
    }
    expect([...builder.done()]).toEqual([-16383, 32767, 0, 8192]);
  });
});

describe('WAV header', () => {
  it('reads its own format, and no other', () => {
    const header = wavHeader({ sampleRate: 44_100, channels: 2 }, 10);
    expect(formatOf(header)).toEqual({ sampleRate: 44_100, channels: 2 });
    new DataView(header).setUint16(20, 1, true); // 16-bit PCM
    expect(formatOf(header)).toBeUndefined();
    expect(formatOf(new ArrayBuffer(10))).toBeUndefined();
  });
});
