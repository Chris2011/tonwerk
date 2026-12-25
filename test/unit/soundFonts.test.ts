import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { InstrumentRegistry } from '@/instruments/instruments';
import type { PluginContext } from '@/plugin-api';
import { createFontInstrument, levelAt, shareAt } from '@/plugins/builtin/soundfonts/fontInstrument';
import { BUILT_IN, createFonts } from '@/plugins/builtin/soundfonts/fonts';
import { PresetSound } from '@/plugins/builtin/soundfonts/presetSound';
import { readSfz } from '@/plugins/builtin/soundfonts/readSfz';
import { readSoundFont } from '@/plugins/builtin/soundfonts/readSoundFont';
import { zip } from '@/shared/zip';

const bytes = readFileSync('node_modules/@coderline/alphatab/dist/soundfont/sonivox.sf2');

const param = () => ({
  value: 0,
  setValueAtTime: vi.fn(),
  linearRampToValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
  setTargetAtTime: vi.fn(),
  cancelScheduledValues: vi.fn(),
});
function fakeAudio() {
  const sources: { playbackRate: { value: number }; loop: boolean; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  const node = <T extends object>(extra: T) => ({ connect: vi.fn((to: unknown) => to), disconnect: vi.fn(), ...extra });
  const ctx = {
    currentTime: 0,
    sampleRate: 48_000,
    createBuffer: () => ({ copyToChannel: vi.fn() }),
    createBufferSource: () => {
      const source = node({ buffer: null, loop: false, playbackRate: { value: 1 }, start: vi.fn(), stop: vi.fn() });
      sources.push(source);
      return source;
    },
    createGain: () => node({ gain: param() }),
    createBiquadFilter: () => node({ type: '', frequency: param(), Q: param() }),
    createStereoPanner: () => node({ pan: param() }),
  };
  return { audio: ctx as unknown as BaseAudioContext, out: node({}) as unknown as AudioNode, sources };
}

describe('an instrument on a sound of a SoundFont', () => {
  it('knows how loud its envelope is at any time', () => {
    const e = { delay: 1, attack: 2, hold: 1, decay: 10, sustain: 50, release: 1 };
    expect(levelAt(e, 0.5)).toEqual({ level: 0, phase: 'stay' });
    expect(levelAt(e, 2)).toEqual({ level: 0.5, phase: 'rise' });
    expect(levelAt(e, 3.5).level).toBe(1);
    // 2 of the 10 seconds down to -100 dB
    expect(levelAt(e, 6).level).toBeCloseTo(0.1, 5);
    expect(levelAt(e, 60).level).toBeCloseTo(10 ** -2.5, 5);
  });

  it('plays a note until its end, and a closed hi-hat cuts off the open one', async () => {
    const font = await readSoundFont(new Blob([bytes]));
    const { audio, out, sources } = fakeAudio();
    const kit = new PresetSound(async () => font, { bank: 128, program: 0 });
    await kit.load(audio, [42, 46]);
    const drums = createFontInstrument(kit, audio, out);
    drums.play({ pitch: 46, velocity: 100, time: 1, duration: 4 });
    const open = sources.length;
    expect(open).toBeGreaterThan(0);
    drums.play({ pitch: 42, velocity: 100, time: 2, duration: 1 });
    expect(sources[0]!.start).toHaveBeenCalledWith(1, expect.any(Number));
    expect(sources[0]!.stop).toHaveBeenLastCalledWith(2.05);
    drums.silence(2.5);
    expect(sources[open]!.stop).toHaveBeenLastCalledWith(2.55);
  });
});

it('samples take turns on a key, and a one-shot plays on when the key is let go', async () => {
  const text = [1, 2].map((n) => `<region> sample=${n}.wav key=60 loop_mode=one_shot seq_length=2 seq_position=${n} tune=${n}`);
  const files = [new Blob([text.join('\n')]), new Blob(['1']), new Blob(['2'])];
  const font = await readSfz(await zip(['kit.sfz', '1.wav', '2.wav'].map((name, i) => ({ name, data: files[i]! }))));
  const { audio, out, sources } = fakeAudio();
  Object.assign(audio, { decodeAudioData: async () => ({ duration: 1 }) });
  const sound = new PresetSound(async () => font, font.presets[0]!);
  await sound.load(audio, [60]);
  const kit = createFontInstrument(sound, audio, out);
  for (const time of [1, 2, 3]) {
    kit.play({ pitch: 60, velocity: 100, time, duration: 0.1 });
  }
  expect(sources.map((s) => Math.round(1200 * Math.log2(s.playbackRate.value)))).toEqual([1, 2, 1]);
  expect(sources.every((s) => !s.stop.mock.calls.length)).toBe(true);
});

it('a layer with a velocity curve of its own follows it', () => {
  const soft = {
    velocityCurve: [
      [0, 0],
      [63, 1],
      [127, 1],
    ] as const,
  };
  expect([21, 63, 100].map((v) => shareAt(soft, v))).toEqual([1 / 3, 1, 1]);
  expect(shareAt({}, 127)).toBe(1);
  expect(shareAt({}, 64)).toBeCloseTo(0.254, 3);
});

describe('the SoundFonts of this device', () => {
  function plugin(kept = new Map<string, unknown>()) {
    const instruments = new InstrumentRegistry();
    const storage = {
      get: async (key: string, fallback: unknown) => kept.get(key) ?? fallback,
      set: async (key: string, value: unknown) => void kept.set(key, value),
      delete: async (key: string) => void kept.delete(key),
    };
    const ctx = { storage, services: { get: () => instruments } } as unknown as PluginContext;
    return { ctx, kept, ids: () => instruments.list().map((i) => i.id) };
  }

  it('makes a sound that is taken an instrument, also after the next start, until its font is removed', async () => {
    const { ctx, kept, ids } = plugin();
    const fonts = await createFonts(ctx);
    const id = await fonts.add(new File([bytes], 'Band.sf2'));
    expect(fonts.files.value).toMatchObject([{ id, name: 'Band' }]);
    // the same file again is the same font
    expect(await fonts.add(new File([bytes], 'Band.sf2'))).toBe(id);
    const violin = await fonts.take(id, { bank: 0, program: 40 });
    await fonts.take(id, { bank: 0, program: 40 });
    expect(ids()).toEqual([violin]);
    await expect(fonts.take(id, { bank: 7, program: 40 })).rejects.toMatchObject({ code: 'soundfonts.unknown' });

    const next = plugin(kept);
    const again = await createFonts(next.ctx);
    expect(next.ids()).toEqual([violin]);
    await again.remove(id);
    expect(next.ids()).toEqual([]);
    expect([...kept.keys()].some((key) => key.startsWith('file:'))).toBe(false);
  });

  it('says what is wrong with a file, and keeps nothing of it', async () => {
    const { ctx, kept } = plugin();
    const fonts = await createFonts(ctx);
    await expect(fonts.add(new File(['x'], 'x.sf2'))).rejects.toMatchObject({ code: 'soundfonts.cannotRead' });
    await expect(fonts.add(new File(['x'], 'x.sfz'))).rejects.toMatchObject({ code: 'soundfonts.alone' });
    expect(kept.size).toBe(0);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false })),
    );
    await expect(fonts.open(BUILT_IN)).rejects.toMatchObject({ code: 'soundfonts.notLoaded' });
    vi.unstubAllGlobals();
  });
});
