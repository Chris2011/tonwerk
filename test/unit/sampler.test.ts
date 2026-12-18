import { afterEach, describe, expect, it, vi } from 'vitest';
import { SAMPLERS } from '@/plugins/builtin/sounds/sampler';

const of = (id: string) => SAMPLERS.find((t) => t.id === `sounds.${id}`)!;

function fakeContext(decode: () => Promise<unknown> = async () => ({ sampleRate: 48_000, getChannelData: () => Float32Array.of(0.5) })) {
  const sources: { playbackRate: { value: number }; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  const gains: { gain: { value: number; setTargetAtTime: ReturnType<typeof vi.fn> } }[] = [];
  const node = <T extends object>(extra: T) => ({ connect: vi.fn((to: unknown) => to), disconnect: vi.fn(), ...extra });
  const ctx = {
    currentTime: 0,
    decodeAudioData: vi.fn(decode),
    createBufferSource: () => {
      const source = node({ buffer: null, playbackRate: { value: 1 }, start: vi.fn(), stop: vi.fn(), onended: null });
      sources.push(source);
      return source;
    },
    createGain: () => {
      const gain = node({ gain: { value: 1, setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() } });
      gains.push(gain);
      return gain;
    },
  };
  return { ctx, audio: ctx as unknown as BaseAudioContext, out: node({}) as unknown as AudioNode, sources, gains };
}

describe('the sampler', () => {
  afterEach(() => vi.unstubAllGlobals());
  const online = () =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(8) })),
    );

  it('plays a prepared note at once, shifted to its pitch, and fades it at its end', async () => {
    online();
    const { audio, out, sources, gains } = fakeContext();
    await of('piano').prepare!(audio, [61]);
    const piano = of('piano').create(audio, out);
    piano.play({ pitch: 61, velocity: 127, time: 1, duration: 2 });
    // from the C below, a semitone up
    expect(sources[0]!.playbackRate.value).toBeCloseTo(2 ** (1 / 12), 5);
    expect(sources[0]!.start).toHaveBeenCalledWith(1);
    expect(gains[0]!.gain.setTargetAtTime).toHaveBeenCalledWith(0, 3, expect.any(Number));
    piano.silence(2);
    expect(sources[0]!.stop).toHaveBeenLastCalledWith(2.05);
  });

  it('a key played before its recording is there sounds as soon as it is – not when it was let go of', async () => {
    online();
    const { audio, out, sources } = fakeContext();
    const banjo = of('banjo').create(audio, out);
    const tapped = banjo.hold({ pitch: 62, velocity: 100, time: 0 });
    banjo.hold({ pitch: 67, velocity: 100, time: 0 });
    tapped(0);
    expect(sources).toHaveLength(0);
    await vi.waitFor(() => expect(sources).toHaveLength(1));
  });

  it('says when a recording cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    await expect(of('bass').prepare!(fakeContext().audio, [40])).rejects.toMatchObject({ code: 'sounds.notLoaded' });
  });
});
