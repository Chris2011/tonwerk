import { useIntervalFn } from '@vueuse/core';
import { effectScope, shallowRef } from 'vue';
import { PPQ, type Instrument, type PluginContext } from '@/plugin-api';
import { BAR } from './pattern';
import { notesOfBar, PARTS, type Program } from './program';

/** Notes are handed over this long before they sound, checked this often. */
const AHEAD_S = 0.2;
const CHECK_MS = 50;
const LEVEL = 0.7;
/** The sounds of so many bars are loaded before a program is heard. */
const LOOKED_AT = 16;

/** Plays a program over and over. Another one takes over where the first is, without a stop. */
export function createLive(ctx: PluginContext) {
  const { engine, song } = ctx.services.get('audio');
  const instruments = ctx.services.get('instruments');
  const scope = effectScope(true);
  const playing = shallowRef(false);
  let now: { program: Program; out: GainNode; made: Map<string, Instrument> } | undefined;
  /** Where the music is at a time (audio clock, ticks): it goes on from here in the tempo of the program. */
  let mark = { time: 0, tick: 0 };
  /** Scheduled up to here. */
  let done = 0;
  /** Counts what was asked for: a program that took long to load does not take over from a later one. */
  let asked = 0;

  const perSecond = (program: Program) => (program.bpm * PPQ) / 60;
  const tickAt = (time: number) => (now ? mark.tick + (time - mark.time) * perSecond(now.program) : 0);

  function schedule(): void {
    if (!now) {
      return;
    }
    const from = Math.max(done, engine.context.currentTime);
    const to = engine.context.currentTime + AHEAD_S;
    if (to <= from) {
      return;
    }
    done = to;
    // a thousandth of a tick: a note on the seam of two stretches plays once, not never
    const [start, end] = [from, to].map((time) => Math.round(tickAt(time) * 1000) / 1000) as [number, number];
    const rate = perSecond(now.program);
    for (let bar = Math.max(0, Math.floor(start / BAR)); bar * BAR < end; bar++) {
      for (const line of now.program.lines) {
        for (const { tick, durationTicks, pitch, velocity } of notesOfBar(line, bar)) {
          const at = bar * BAR + tick;
          if (at >= start && at < end) {
            const time = mark.time + (at - mark.tick) / rate;
            now.made.get(line.part)?.play({ pitch, velocity, time, duration: durationTicks / rate });
          }
        }
      }
    }
  }
  scope.run(() => useIntervalFn(schedule, CHECK_MS));

  function stop(): void {
    asked++;
    playing.value = false;
    if (now) {
      for (const instrument of now.made.values()) {
        instrument.silence(engine.context.currentTime);
        instrument.dispose();
      }
      now.out.disconnect();
      now = undefined;
    }
  }
  // one of both: the song or the patterns
  const changed = song.changed.on(() => song.playing && stop());

  /** The kinds of instruments a program needs, with its sounds loaded. */
  async function load(program: Program) {
    const pitches = new Map<string, Set<number>>();
    for (const line of program.lines) {
      const of = pitches.get(line.part) ?? new Set();
      pitches.set(line.part, of);
      for (let bar = 0; bar < LOOKED_AT; bar++) {
        notesOfBar(line, bar).forEach((n) => of.add(n.pitch));
      }
    }
    return Promise.all(
      [...pitches].map(async ([part, of]) => {
        const type = instruments.forTrack(PARTS[part]!.instrument);
        await type?.prepare?.(engine.context, of);
        return { part, type };
      }),
    );
  }

  return {
    playing,
    /** Bars since it began, with their parts; undefined while it is quiet. */
    position: () => (now ? Math.max(0, tickAt(engine.context.currentTime) / BAR) : undefined),
    async play(program: Program): Promise<void> {
      const number = ++asked;
      playing.value = true;
      try {
        await engine.resume();
        const types = await load(program);
        if (number !== asked) {
          return;
        }
        if (!now) {
          const out = engine.context.createGain();
          out.gain.value = LEVEL;
          out.connect(engine.master);
          done = engine.context.currentTime + 0.05;
          mark = { time: done, tick: 0 };
          now = { program, out, made: new Map() };
        } else {
          // what is scheduled already sounds in the old tempo
          const time = Math.max(done, engine.context.currentTime);
          mark = { time, tick: tickAt(time) };
          done = time;
          now.program = program;
        }
        for (const { part, type } of types) {
          if (type && !now.made.has(part)) {
            now.made.set(part, type.create(engine.context, now.out));
          }
        }
        schedule();
      } catch (error) {
        if (number === asked) {
          stop();
          throw error;
        }
      }
    },
    stop,
    dispose(): void {
      stop();
      changed.dispose();
      scope.stop();
    },
  };
}
