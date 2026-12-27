import { nextTick } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import type { PluginContext } from '@/plugin-api';
import { createEditor } from '@/plugins/builtin/sound-editor/editor';
import { lengthOf, readPieces, replace, slice, zeroCrossing, type Piece } from '@/plugins/builtin/sound-editor/pieces';
import { formatTime, parseTime } from '@/plugins/builtin/sound-editor/time';
import { fromPeaks, fromSamples } from '@/plugins/builtin/sound-editor/wave';

const RATE = 1000;
const piece = (sourceId: string, offset: number, length: number): Piece => ({ sourceId, offset, length });
/** Recordings whose samples are their own places: 0, 1, 2 … */
const read = async (_id: string, start: number, count: number) => [Float32Array.from({ length: count }, (_, i) => start + i)];

describe('pieces', () => {
  const pieces = [piece('a', 0, 10), piece('b', 100, 10)];

  it('takes a part out across two recordings and puts another there', () => {
    expect(slice(pieces, 8, 13)).toEqual([piece('a', 8, 2), piece('b', 100, 3)]);
    expect(replace(pieces, 8, 13)).toEqual([piece('a', 0, 8), piece('b', 103, 7)]);
    expect(replace(pieces, 5, 5, [{ offset: 0, length: 3 }])).toEqual([
      piece('a', 0, 5),
      { offset: 0, length: 3 },
      piece('a', 5, 5),
      piece('b', 100, 10),
    ]);
    expect(lengthOf(replace(pieces, 0, 20))).toBe(0);
  });

  it('reads the samples one after the other, silence between, mono on both sides', async () => {
    const [left, right] = await readPieces([piece('a', 5, 3), { offset: 0, length: 2 }, piece('b', 50, 3)], 2, 1, 6, read);
    expect([...left!]).toEqual([6, 7, 0, 0, 50, 51]);
    expect(right).toEqual(left);
  });

  it('finds the nearest place where the wave goes up through zero', () => {
    const wave = Float32Array.from({ length: 100 }, (_, i) => Math.sin(((i - 20.5) / 40) * 2 * Math.PI));
    expect(zeroCrossing([wave], 30)).toBe(21);
    expect(zeroCrossing([wave], 50)).toBe(61);
    expect(zeroCrossing([new Float32Array(100).fill(0.5)], 30)).toBe(30);
  });
});

describe('waveform of a cut sound', () => {
  it('shows each piece where it plays, from the peaks and from the samples', () => {
    const loud = Int16Array.from([-100, 100, -200, 200, -300, 300, -400, 400]);
    const view = { from: 0, length: 30, columns: 3, framesPerPeak: 10 };
    expect([...fromPeaks([piece('a', 20, 10), { offset: 0, length: 10 }, piece('a', 0, 10)], () => loud, view)]).toEqual([
      -300, 300, 0, 0, -100, 100,
    ]);
    expect([...fromSamples([Float32Array.of(0, 1, -1, 0), Float32Array.of(0, 0, 0, 2)], 2)]).toEqual([0, 32767, -32767, 32767]);
  });
});

describe('times', () => {
  it('writes and reads minutes and seconds', () => {
    expect([formatTime(0), formatTime(62.5), formatTime(59.96), formatTime(3.0405, 3)]).toEqual(['0:00.0', '1:02.5', '1:00.0', '0:03.041']);
    expect([parseTime('1:02.5'), parseTime(' 62,5 '), parseTime('x'), parseTime('')]).toEqual([62.5, 62.5, undefined, undefined]);
  });
});

/** An editor on a disk of made-up recordings; `kept`: what the plugin's storage holds. */
async function setup(kept: Record<string, unknown> = {}, there = ['a']) {
  const store = {
    read: vi.fn(read),
    info: async (id: string) => (there.includes(id) ? { id } : Promise.reject(new Error('gone'))),
    create: async () => {
      let frames = 0;
      return { write: ([c]: Float32Array[]) => (frames += c!.length), finish: async () => ({ id: 'new', frames }) };
    },
  };
  const sound = { numberOfChannels: 2, length: 500, getChannelData: () => new Float32Array(500) };
  const services: Record<string, unknown> = {
    audio: {
      store,
      engine: { context: { sampleRate: RATE, currentTime: 0 } },
      files: { decode: async (file: File) => (file.name.endsWith('.txt') ? Promise.reject(new Error('no')) : sound) },
    },
    input: {},
  };
  const ctx = {
    services: { get: (id: string) => services[id] },
    storage: {
      get: async (key: string, fallback: unknown) => kept[key] ?? fallback,
      set: async (key: string, v: unknown) => void (kept[key] = v),
    },
  } as unknown as PluginContext;
  const editor = createEditor(ctx);
  await editor.loaded;
  await nextTick();
  return { editor, kept };
}
const SOUND = { name: 'Take', sampleRate: RATE, channels: 1, pieces: [piece('a', 0, 1000)] };

describe('sound editor', () => {
  it('deletes, keeps, silences, copies and pastes what is marked, and undoes each step', async () => {
    const { editor, kept } = await setup({ sound: SOUND, smooth: false });
    editor.mark(600, 200);
    await editor.edit('copy');
    await editor.edit('delete');
    expect(editor.sound.value!.pieces).toEqual([piece('a', 0, 200), piece('a', 600, 400)]);
    expect(editor.marked.value).toEqual({ from: 200, to: 200 });
    editor.mark(600);
    await editor.edit('paste');
    expect(editor.sound.value!.pieces.at(-1)).toEqual(piece('a', 200, 400));
    expect(editor.marked.value).toEqual({ from: 600, to: 1000 });
    await editor.edit('silence');
    expect(editor.sound.value!.pieces.at(-1)).toEqual({ offset: 0, length: 400 });
    editor.mark(100, 300);
    await editor.edit('keep');
    expect(editor.length.value).toBe(200);
    expect(kept.sound).toEqual(editor.sound.value);
    for (let i = 0; i < 4; i++) {
      await editor.edit('undo');
    }
    expect(editor.sound.value).toEqual(SOUND);
    expect(editor.can.undo()).toBe(false);
    await editor.edit('redo');
    expect(editor.length.value).toBe(600);
  });

  it('refuses a cut with nothing marked, and never marks beyond the sound', async () => {
    const { editor } = await setup({ sound: SOUND });
    await expect(editor.edit('delete')).rejects.toMatchObject({ code: 'sound-editor.nothing' });
    editor.mark(-50, 5000);
    expect(editor.marked.value).toEqual({ from: 0, to: 1000 });
  });

  it('opens a file in place of the sound, which undo brings back; a file that is no sound changes nothing', async () => {
    const { editor } = await setup({ sound: SOUND });
    await editor.open(new File([], 'My song.mp3'));
    expect(editor.sound.value).toEqual({ name: 'My song', sampleRate: RATE, channels: 2, pieces: [piece('new', 0, 500)] });
    await editor.edit('undo');
    expect(editor.sound.value).toEqual(SOUND);
    await expect(editor.open(new File([], 'notes.txt'))).rejects.toMatchObject({ code: 'sound-editor.cannotRead' });
    expect([editor.sound.value, editor.state.value]).toEqual([SOUND, 'idle']);
  });

  it('has nothing to undo after the first sound', async () => {
    const { editor } = await setup();
    await editor.open(new File([], 'My song.mp3'));
    expect(editor.can.undo()).toBe(false);
  });

  it('starts empty when a recording is gone from the device', async () => {
    const { editor } = await setup({ sound: SOUND }, []);
    expect(editor.sound.value).toBeNull();
  });

  it('gives all samples to be saved', async () => {
    const { editor } = await setup({ sound: SOUND, smooth: false });
    editor.mark(1, 999);
    await editor.edit('delete');
    const saved = await editor.save(async (samples, rate, name) => ({ samples: samples.map((c) => [...c]), rate, name }));
    expect(saved).toEqual({ samples: [[0, 999]], rate: RATE, name: 'Take' });
  });
});
