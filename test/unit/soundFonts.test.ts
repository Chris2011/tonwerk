import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { createFontInstrument, levelAt } from '@/plugins/builtin/soundfonts/fontInstrument';
import { PresetSound } from '@/plugins/builtin/soundfonts/presetSound';
import { readSoundFont } from '@/plugins/builtin/soundfonts/readSoundFont';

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
