import { describe, expect, it, vi } from 'vitest';
import { SongTransport, type SongBeat } from '@/audio/songTransport';
import type { Timer } from '@/audio/transport';
import { timelineOf } from '@/project/timeline';
import { PPQ } from '@/project/types';

/** 4/4 at 120: a beat is half a second, a bar two. */
const four = { ppq: PPQ, tempoMap: [{ tick: 0, bpm: 120 }], meterMap: [{ bar: 0, numerator: 4, denominator: 4 }] } as const;
const song = (over: Partial<Pick<Parameters<typeof timelineOf>[0], 'tempoMap' | 'meterMap'>> = {}) =>
  timelineOf({ ppq: PPQ, tempoMap: [...four.tempoMap], meterMap: [...four.meterMap], ...over });
const BAR = PPQ * 4;

function setUp(timeline = song()) {
  let now = 100;
  let fn: (() => void) | undefined;
  const timer: Timer = { set: (f) => (fn = f), clear: () => (fn = undefined) };
  const transport = new SongTransport(() => now, timeline, timer);
  const beats: SongBeat[] = [];
  transport.beat.on((b) => beats.push(b));
  return {
    transport,
    beats,
    /** Lets time pass, the timer firing every 25 ms. */
    run(seconds: number) {
      const end = now + seconds;
      while (now < end - 1e-9) {
        now = Math.min(end, now + 0.025);
        fn?.();
      }
    },
    jump: (seconds: number) => (now += seconds),
    now: () => now,
  };
}
const rounded = (beats: SongBeat[]) => beats.map((b) => [+(b.time - 100.05).toFixed(6), b.inBar]);

describe('song transport', () => {
  it('plays from anywhere, stops where it is, and goes on from there', () => {
    const { transport, run } = setUp();
    transport.seek(3);
    expect(transport.position).toBe(3);
    transport.play();
    run(1.05);
    expect(transport.position).toBeCloseTo(4);
    expect(transport.positionTick).toBeCloseTo(2 * BAR);
    transport.stop();
    run(5);
    expect(transport.position).toBeCloseTo(4);
    transport.play();
    run(0.55);
    expect(transport.position).toBeCloseTo(4.5);
    transport.seek(0); // while playing
    run(0.3);
    expect(transport.position).toBeCloseTo(0.25);
    expect(transport.playing).toBe(true);
  });

  it('announces each beat once, on time, with its place in the bar – through meter and tempo changes', () => {
    const { transport, beats, run } = setUp(
      song({
        meterMap: [
          { bar: 0, numerator: 3, denominator: 4 },
          { bar: 1, numerator: 6, denominator: 8 },
        ],
        tempoMap: [
          { tick: 0, bpm: 120 },
          { tick: PPQ * 3, bpm: 60 },
        ],
      }),
    );
    transport.play();
    run(4.4);
    expect(rounded(beats)).toEqual([
      [0, 0],
      [0.5, 1],
      [1, 2],
      [1.5, 0], // 6/8 at 60: an eighth is half a second
      [2, 1],
      [2.5, 2],
      [3, 3],
      [3.5, 4],
      [4, 5],
    ]);
  });

  it('loops without losing or doubling a beat, however often', () => {
    const { transport, beats, run } = setUp();
    transport.setLoop({ startTick: BAR, endTick: BAR + 3 * PPQ }); // seconds 2 … 3.5
    transport.seek(1);
    transport.play();
    run(400);
    const played = rounded(beats);
    expect(played.map(([time]) => time)).toEqual(played.map((_, i) => i * 0.5));
    expect(played.slice(0, 9).map(([, inBar]) => inBar)).toEqual([2, 3, 0, 1, 2, 0, 1, 2, 0]);
    expect(transport.position).toBeGreaterThanOrEqual(2);
    expect(transport.position).toBeLessThan(3.5);
  });

  it('says what sounds when: stretches that join up, also across the seams of a loop', () => {
    const { transport, now } = setUp();
    transport.setLoop({ startTick: BAR, endTick: 2 * BAR }); // seconds 2 … 4
    transport.seek(3);
    transport.play();
    const at = now() + 0.05;
    expect(transport.stretches(at - 1, at + 4)).toEqual([
      { time: at, from: 3, to: 4 },
      { time: at + 1, from: 2, to: 4 },
      { time: expect.closeTo(at + 3), from: 2, to: expect.closeTo(3) },
    ]);
    // a piece at a time gives the same as all at once
    const pieces = Array.from({ length: 500 }, (_, i) => transport.stretches(at + i * 0.1, at + (i + 1) * 0.1)).flat();
    expect(pieces.reduce((sum, s) => sum + s.to - s.from, 0)).toBeCloseTo(50);
    expect(pieces.every((s) => s.from >= 2 && s.to <= 4 && s.to > s.from)).toBe(true);
  });

  it('a loop behind the position does nothing; one set while playing catches', () => {
    const { transport, run } = setUp();
    transport.seek(5);
    transport.setLoop({ startTick: 0, endTick: BAR });
    transport.play();
    run(1.05);
    expect(transport.position).toBeCloseTo(6);
    transport.setLoop({ startTick: 3 * BAR, endTick: 4 * BAR }); // seconds 6 … 8
    run(2.5);
    expect(transport.position).toBeCloseTo(6.5);
    transport.setLoop(undefined);
    run(2);
    expect(transport.position).toBeCloseTo(8.5);
    expect(() => transport.setLoop({ startTick: 5, endTick: 5 })).toThrow(RangeError);
  });

  it('counts in – from the middle of a bar too – while the song waits', () => {
    const { transport, beats, run } = setUp();
    transport.seek(1); // third beat
    transport.play(1);
    run(1);
    expect(transport.position).toBe(1);
    expect(transport.stretches(0, 101)).toEqual([]);
    run(2);
    expect(transport.position).toBeCloseTo(1.95);
    expect(rounded(beats)).toEqual([
      [0, 2],
      [0.5, 3],
      [1, 0],
      [1.5, 1],
      [2, 2], // here the song begins
      [2.5, 3],
      [3, 0],
    ]);
    expect(beats.map((b) => b.countIn)).toEqual([true, true, true, true, false, false, false]);
  });

  it('stays at its bar when the tempo changes, and so does the loop', () => {
    const { transport, run } = setUp();
    transport.setLoop({ startTick: BAR, endTick: 2 * BAR });
    transport.seek(3);
    transport.play();
    run(0.55);
    const changed = vi.fn();
    transport.changed.on(changed);
    transport.setTimeline(song({ tempoMap: [{ tick: 0, bpm: 60 }] }));
    expect(changed).toHaveBeenCalledTimes(1);
    expect(transport.positionTick).toBeCloseTo(1.75 * BAR);
    run(1.5); // the loop ends at second 8 now and begins at 4
    expect(transport.position).toBeCloseTo(4.5);
  });

  it('skips the beats of a stall instead of sounding them all at once', () => {
    const { transport, beats, jump, run, now } = setUp();
    transport.play();
    jump(10);
    run(0.025);
    expect(beats.slice(1).every((b) => b.time >= now() - 0.03)).toBe(true);
    expect(beats.length).toBeLessThan(4);
  });
});

describe('timeline', () => {
  it('finds the tick of a time and the meter of a bar', () => {
    const timeline = song({
      tempoMap: [
        { tick: 0, bpm: 120 },
        { tick: BAR, bpm: 60 },
      ],
      meterMap: [...four.meterMap, { bar: 2, numerator: 3, denominator: 4 }],
    });
    for (const tick of [0, 100, BAR, BAR + 777, 5 * BAR]) {
      expect(timeline.tick(timeline.ms(tick))).toBeCloseTo(tick);
    }
    expect([0, 1, 2, 9].map((bar) => timeline.meter(bar).numerator)).toEqual([4, 4, 3, 3]);
  });
});
