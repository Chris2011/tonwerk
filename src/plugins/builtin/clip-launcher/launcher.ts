import { useIntervalFn } from '@vueuse/core';
import { effectScope, shallowRef } from 'vue';
import { PPQ, timelineOf, type Instrument, type PluginContext } from '@/plugin-api';
import { launch, nextBar, notesOfRuns, type Column, type Run } from './grid';

/** Notes are handed over this long before they sound, checked this often. */
const AHEAD_S = 0.3;
const CHECK_MS = 100;

/** What a column does now: the scene it plays, and the one that begins on the next bar (`null`: it stops there). */
export interface ColumnState {
  playing?: number;
  next?: number | null;
}

/**
 * Plays slots of the grid over and over, a column at a time, in the tempo of the song; what is launched while others
 * play begins on the next bar. Each column through its track's instrument, straight to the master.
 */
// shortcut: plays past the track's fader and effects in the tempo and meter at the song's start; route through the mixer when someone asks
export function createLauncher(ctx: PluginContext) {
  const { engine, song } = ctx.services.get('audio');
  const instruments = ctx.services.get('instruments');
  const scope = effectScope(true);
  const columns = new Map<string, { runs: Run[]; instrument: Instrument; out: GainNode }>();
  /** Reactive: for the view. */
  const state = shallowRef<Record<string, ColumnState>>({});
  /** The audio time of the launcher's tick 0, its ticks per second and bar; `undefined` while nothing plays. */
  let clock: { began: number; perTick: number; barTicks: number } | undefined;
  /** Scheduled up to here (audio time). */
  let done = 0;
  /** Counts the starts: one that took long to load does not play after a later one. */
  let starts = 0;

  const tickAt = (time: number) => (clock ? (time - clock.began) / clock.perTick : 0);
  function update(): void {
    const now = tickAt(engine.context.currentTime);
    const next: Record<string, ColumnState> = {};
    for (const [id, { runs }] of columns) {
      const playing = runs.find((r) => r.from <= now && (r.to ?? Infinity) > now);
      const later = runs.find((r) => r.from > now);
      const ends = runs.some((r) => r.to !== undefined && r.to > now);
      next[id] = { playing: playing?.scene, next: later ? later.scene : ends ? null : undefined };
    }
    state.value = next;
  }
  function schedule(): void {
    if (!clock) {
      return;
    }
    const from = Math.max(done, engine.context.currentTime);
    const to = engine.context.currentTime + AHEAD_S;
    if (to > from) {
      done = to;
      for (const { runs, instrument } of columns.values()) {
        for (const n of notesOfRuns(runs, tickAt(from), tickAt(to))) {
          const time = clock.began + n.tick * clock.perTick;
          instrument.play({ pitch: n.pitch, velocity: n.velocity, time, duration: n.durationTicks * clock.perTick });
        }
      }
    }
    // what has ended is forgotten; with nothing left the clock stops, and the next launch begins at once
    const now = tickAt(engine.context.currentTime);
    for (const column of columns.values()) {
      column.runs = column.runs.filter((r) => (r.to ?? Infinity) > now);
    }
    if ([...columns.values()].every((c) => !c.runs.length)) {
      clock = undefined;
    }
    update();
  }
  scope.run(() => useIntervalFn(schedule, CHECK_MS));

  /** The tick from which nothing is scheduled yet, on a bar line: there a change can begin. */
  function startTick(): number {
    if (!clock) {
      const project = ctx.project.get();
      const { numerator, denominator } = timelineOf(project).meter(0);
      clock = {
        began: engine.context.currentTime + 0.05,
        perTick: 60 / project.tempoMap[0]!.bpm / PPQ,
        barTicks: (numerator * 4 * PPQ) / denominator,
      };
      done = clock.began;
      return 0;
    }
    return nextBar(tickAt(Math.max(done, engine.context.currentTime)), clock.barTicks);
  }
  async function columnOf({ trackId, instrument, slots }: Column) {
    const known = columns.get(trackId);
    if (known) {
      return known;
    }
    const type = instruments.forTrack(instrument);
    if (!type) {
      return undefined;
    }
    await type.prepare?.(engine.context, new Set(slots.flatMap((s) => s?.notes.map((n) => n.pitch) ?? [])));
    const out = engine.context.createGain();
    out.connect(engine.master);
    const made = {
      runs: [] as Run[],
      out,
      instrument: type.create(engine.context, out, 'params' in instrument ? instrument.params : undefined),
    };
    columns.set(trackId, made);
    return made;
  }

  return {
    state,
    /** Launches a scene in these columns: each plays its slot there, or stops where it has none. */
    async launch(grid: readonly Column[], scene: number): Promise<void> {
      const start = ++starts;
      await engine.resume();
      if (song.playing) {
        song.stop();
      }
      const ready = await Promise.all(grid.map(async (column) => ({ column, made: await columnOf(column) })));
      if (start !== starts) {
        return;
      }
      const at = startTick();
      for (const { column, made } of ready) {
        if (made) {
          made.runs = launch(made.runs, at, scene, column.slots[scene]);
        }
      }
      schedule();
    },
    /** Stops these columns (all: every one) on the next bar. */
    stop(trackIds?: readonly string[]): void {
      starts++;
      if (!clock) {
        return;
      }
      const at = startTick();
      for (const [id, column] of columns) {
        if (!trackIds || trackIds.includes(id)) {
          column.runs = launch(column.runs, at, -1);
        }
      }
      update();
    },
    /** Silent at once, everything let go of. */
    halt(): void {
      starts++;
      for (const { instrument, out } of columns.values()) {
        instrument.silence(engine.context.currentTime);
        instrument.dispose();
        out.disconnect();
      }
      columns.clear();
      clock = undefined;
      state.value = {};
    },
    dispose(): void {
      this.halt();
      scope.stop();
    },
  };
}
