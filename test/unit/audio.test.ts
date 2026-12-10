import { describe, expect, it, vi } from 'vitest';
import { AudioEngine } from '@/audio/audioEngine';
import { Metronome } from '@/audio/metronome';
import { SongTransport } from '@/audio/songTransport';
import { Transport, type Beat, type Timer } from '@/audio/transport';
import { createProject } from '@/project/schema';
import { timelineOf } from '@/project/timeline';

/** Just enough of an AudioContext to check what the code schedules. */
function fakeContext() {
  const param = () => ({ value: 1, setTargetAtTime: vi.fn(), setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
  const node = () => ({ connect: vi.fn((next: unknown) => next) });
  const oscillators: { frequency: { value: number }; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  const ctx = {
    currentTime: 0,
    state: 'suspended' as AudioContextState,
    destination: {},
    resume: vi.fn(async () => {
      ctx.state = 'running';
    }),
    createGain: () => ({ ...node(), gain: param() }),
    createOscillator: () => {
      const osc = { ...node(), frequency: { value: 0 }, start: vi.fn(), stop: vi.fn() };
      oscillators.push(osc);
      return osc;
    },
  };
  return { ctx, oscillators, asContext: () => ctx as unknown as AudioContext };
}

/** A timer the test drives by hand. */
function manualTimer() {
  let fn: (() => void) | undefined;
  const timer: Timer = { set: (f) => (fn = f), clear: () => (fn = undefined) };
  return {
    timer,
    tick: () => fn?.(),
    get active() {
      return !!fn;
    },
  };
}

describe('AudioEngine', () => {
  it('creates the context on first use and resumes it', async () => {
    const fake = fakeContext();
    const create = vi.fn(fake.asContext);
    const engine = new AudioEngine(create);
    expect(create).not.toHaveBeenCalled();
    expect(engine.running).toBe(false);
    await engine.resume();
    expect(create).toHaveBeenCalledTimes(1);
    expect(engine.running).toBe(true);
    void engine.master;
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('clamps and fades the master volume', () => {
    const engine = new AudioEngine(fakeContext().asContext);
    engine.setVolume(3);
    expect(engine.master.gain.setTargetAtTime).toHaveBeenCalledWith(1, 0, 0.01);
  });

  it('unlocks once on the first gesture', async () => {
    const fake = fakeContext();
    const engine = new AudioEngine(fake.asContext);
    const target = new EventTarget();
    engine.unlockOnGesture(target);
    target.dispatchEvent(new Event('pointerdown'));
    target.dispatchEvent(new Event('keydown'));
    await Promise.resolve();
    expect(fake.ctx.resume).toHaveBeenCalledTimes(1);
  });
});

describe('Transport', () => {
  function setup() {
    let now = 10;
    const t = manualTimer();
    const transport = new Transport(() => now, t.timer);
    const beats: Beat[] = [];
    transport.beat.on((b) => beats.push(b));
    return { transport, beats, t, advance: (s: number) => ((now += s), t.tick()) };
  }

  it('announces beats ahead with exact audio times', () => {
    const s = setup(); // 120 BPM = one beat every 0.5 s
    s.transport.start();
    expect(s.beats.map((b) => b.time)).toEqual([10]);
    s.advance(0.45); // horizon 10.55 → beat 1 at 10.5
    expect(s.beats.map((b) => [b.index, b.time, b.inBar])).toEqual([
      [0, 10, 0],
      [1, 10.5, 1],
    ]);
    s.advance(1.6); // up to 12.15 → beats 2, 3, 4 (12.0); beat 4 is a downbeat again
    expect(s.beats.at(-1)).toEqual({ index: 4, time: 12, inBar: 0 });
  });

  it('changes tempo without a jump and stops cleanly', () => {
    const s = setup();
    s.transport.start();
    s.advance(1); // position 2 beats
    expect(s.transport.position).toBeCloseTo(2, 10);
    s.transport.setBpm(60);
    s.advance(1); // one more beat at 60 BPM
    expect(s.transport.position).toBeCloseTo(3, 10);
    s.transport.stop();
    expect(s.t.active).toBe(false);
    expect(s.transport.position).toBe(0);
    expect(() => s.transport.setBpm(5)).toThrow(RangeError);
  });
});

describe('Metronome', () => {
  it('clicks only while enabled, higher on the downbeat', () => {
    const fake = fakeContext();
    const engine = new AudioEngine(fake.asContext);
    let now = 0;
    const t = manualTimer();
    const transport = new Transport(() => now, t.timer);
    const song = new SongTransport(() => now, timelineOf(createProject()), manualTimer().timer);
    const metronome = new Metronome(engine, transport, song);

    transport.start();
    expect(fake.oscillators).toHaveLength(0);
    metronome.enabled = true;
    now = 0.45;
    t.tick(); // beat 1
    now = 1.95;
    t.tick(); // beats 2, 3, 4
    expect(fake.oscillators.map((o) => o.frequency.value)).toEqual([1000, 1000, 1000, 1500]);
    expect(fake.oscillators[3]!.start).toHaveBeenCalledWith(2);
    // a song counts in with clicks; its own beats click only when asked
    for (const countIn of [true, false]) {
      song.beat.emit({ time: 3, inBar: 0, countIn });
    }
    expect(fake.oscillators).toHaveLength(5);
    metronome.inSong = true;
    song.beat.emit({ time: 4, inBar: 0, countIn: false });
    expect(fake.oscillators).toHaveLength(6);
    metronome.dispose();
  });
});
