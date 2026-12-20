import { useIntervalFn } from '@vueuse/core';
import { effectScope, shallowRef } from 'vue';
import { PPQ, type PluginContext } from '@/plugin-api';
import { notesBetween, type Loop } from './loops';
import type { MakePlayer, Player } from './recorded';

/** Notes are handed over this long before they sound, checked this often. */
const AHEAD_S = 0.3;
const CHECK_MS = 100;
/** A little under the tracks it is heard with. */
const LEVEL = 0.7;

/**
 * Hears a loop over and over without putting it into the song: with the song while that plays – in time with it, from
 * `startTick` on – and by itself else, at `bpm`.
 */
export function createPreview(ctx: PluginContext) {
  const { engine, song } = ctx.services.get('audio');
  const instruments = ctx.services.get('instruments');
  const scope = effectScope(true);
  const playing = shallowRef<string>();
  let now: { loop: Loop; startTick: number; bpm: number; instrument: Player; out: GainNode } | undefined;
  /** Scheduled up to here, and when it began by itself (audio clock). */
  let done = 0;
  let began = 0;
  /** Counts the starts: one that took long to load does not play over the next. */
  let starts = 0;

  function begin(): void {
    began = done = engine.context.currentTime + 0.05;
  }
  function schedule(): void {
    if (!now) {
      return;
    }
    const { loop, startTick, bpm, instrument } = now;
    const from = Math.max(done, engine.context.currentTime);
    const to = engine.context.currentTime + AHEAD_S;
    if (to <= from) {
      return;
    }
    done = to;
    const perTick = 60 / bpm / PPQ;
    // a thousandth of a tick: a note on the seam of two stretches plays once, not never
    const tick = (ticks: number) => Math.round(ticks * 1000) / 1000;
    const stretches = song.playing
      ? song.stretches(from, to).map((s) => ({
          from: tick(song.tickAt(s.from) - startTick),
          to: tick(song.tickAt(s.to) - startTick),
          at: (t: number) => s.time + song.secondsAt(t + startTick) - s.from,
        }))
      : [{ from: tick((from - began) / perTick), to: tick((to - began) / perTick), at: (t: number) => began + t * perTick }];
    for (const s of stretches) {
      for (const n of notesBetween(loop, s.from, s.to)) {
        const time = s.at(n.tick);
        instrument.play({ pitch: n.pitch, velocity: n.velocity, time, duration: s.at(n.tick + n.durationTicks) - time });
      }
    }
  }
  scope.run(() => useIntervalFn(schedule, CHECK_MS));
  // the song started, stopped or jumped: what was scheduled holds no longer
  const changed = song.changed.on(() => {
    if (now) {
      now.instrument.silence(engine.context.currentTime);
      begin();
      schedule();
    }
  });

  function stop(): void {
    starts++;
    playing.value = undefined;
    if (now) {
      now.instrument.silence(engine.context.currentTime);
      now.instrument.dispose();
      now.out.disconnect();
      now = undefined;
    }
  }
  return {
    /** The id of the loop that is heard. */
    playing,
    /** `load`: gets what plays it, for a loop that is no notes for an instrument. */
    async play(loop: Loop, startTick: number, bpm: number, load?: () => Promise<MakePlayer>): Promise<void> {
      stop();
      const start = starts;
      playing.value = loop.id;
      try {
        await engine.resume();
        const type = load ? undefined : instruments.forTrack({ instrumentId: loop.instrumentId });
        await type?.prepare?.(engine.context, new Set(loop.notes.map((n) => n.pitch)));
        const make = load ? await load() : type?.create.bind(type);
        if (!make || start !== starts) {
          return;
        }
        const out = engine.context.createGain();
        out.gain.value = LEVEL;
        out.connect(engine.master);
        now = { loop, startTick, bpm, out, instrument: make(engine.context, out) };
        begin();
        schedule();
      } catch (error) {
        if (start === starts) {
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
