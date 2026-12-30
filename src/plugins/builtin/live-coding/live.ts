import { useIntervalFn } from '@vueuse/core';
import { effectScope, shallowRef } from 'vue';
import type { Instrument, PluginContext } from '@/plugin-api';
import { notesBetween, ownClock, songClock, type Clock } from './clock';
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
  let now:
    | { program: Program; out: GainNode; made: Map<string, Instrument>; clock: Clock; own?: ReturnType<typeof ownClock>; looped?: boolean }
    | undefined;
  /** Scheduled up to here. */
  let done = 0;
  /** Counts what was asked for: a program that took long to load does not take over from a later one. */
  let asked = 0;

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
    for (const { part, ...note } of notesBetween(now.program, now.clock, from, to)) {
      now.made.get(part)?.play(note);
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
      const { looped } = now;
      now = undefined;
      if (looped) {
        song.setLoop(undefined);
      }
    }
  }
  const changed = song.changed.on(() => {
    // by itself: one of both, the song or the patterns; with the song: until that stops
    if (now && song.playing === !!now.own) {
      stop();
    } else if (now && song.playing) {
      // it jumped: what was scheduled holds no longer
      now.made.forEach((instrument) => instrument.silence(engine.context.currentTime));
      done = 0;
      schedule();
    }
  });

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
    /** Whether the song is played along with. */
    withSong: () => !!now && !now.own,
    /** The bar it is in, and how much of that is over (0 … 1); undefined while it is quiet. */
    position() {
      if (!now) {
        return undefined;
      }
      const { clock } = now;
      const tick = clock.position();
      const bar = clock.bar(tick);
      const start = clock.barStart(bar);
      return { bar, at: (tick - start) / (clock.barStart(bar + 1) - start) };
    },
    /** `along`: with the song, once that plays, in its tempo – else by itself. `end`: all of the song up to there again and again. */
    async play(program: Program, along?: { end?: number }): Promise<void> {
      const number = ++asked;
      playing.value = true;
      try {
        await engine.resume();
        const types = await load(program);
        if (number !== asked) {
          return;
        }
        // the song began while the sounds were loading
        if (!along && song.playing) {
          stop();
          return;
        }
        if (now && !!now.own === !!along) {
          stop();
          asked = number;
          playing.value = true;
        }
        if (now) {
          now.own?.setTempo(program.bpm, Math.max(done, engine.context.currentTime));
          now.program = program;
        } else {
          const out = engine.context.createGain();
          out.gain.value = LEVEL;
          out.connect(engine.master);
          done = engine.context.currentTime + 0.05;
          if (along?.end) {
            song.setLoop({ startTick: 0, endTick: along.end });
          }
          const own = along ? undefined : ownClock(() => engine.context.currentTime, done, program.bpm);
          now = { program, out, made: new Map(), clock: own ?? songClock(song), own, looped: !!along?.end };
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
