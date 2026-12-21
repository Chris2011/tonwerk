import type { DeepReadonly } from 'vue';
import type { InstrumentRef, Part, PhraseNote, Project } from '@/plugin-api';

/** What a slot plays over and over: the notes of one track in one part of the song. */
export interface Slot {
  lengthTicks: number;
  notes: PhraseNote[];
}

/** A column: an instrument track, with a slot for each part (scene); empty where it plays nothing. */
export interface Column {
  trackId: string;
  name: string;
  instrument: DeepReadonly<InstrumentRef>;
  slots: (Slot | undefined)[];
}

/** The clips of the song as a grid: its parts are the scenes, its instrument tracks the columns. */
export function gridOf(project: DeepReadonly<Pick<Project, 'tracks'>>, parts: readonly Pick<Part, 'startTick' | 'endTick'>[]): Column[] {
  return project.tracks.flatMap((track) =>
    track.kind === 'instrument'
      ? [
          {
            trackId: track.id,
            name: track.name,
            instrument: track.instrument,
            slots: parts.map(({ startTick, endTick }): Slot | undefined => {
              const notes = track.clips.flatMap((clip) =>
                clip.notes
                  .filter((n) => n.tick < clip.lengthTicks)
                  .map((n) => ({ ...n, tick: clip.startTick + n.tick - startTick }))
                  .filter((n) => n.tick >= 0 && n.tick < endTick - startTick)
                  .map((n) => ({ ...n, durationTicks: Math.min(n.durationTicks, endTick - startTick - n.tick) })),
              );
              return notes.length ? { lengthTicks: endTick - startTick, notes } : undefined;
            }),
          },
        ]
      : [],
  );
}

/** A slot that plays from a tick of the launcher on, until another one takes over. */
export interface Run {
  scene: number;
  slot: Slot;
  from: number;
  to?: number;
}

/** The first bar line at or after a tick. */
export const nextBar = (tick: number, barTicks: number) => Math.ceil(tick / barTicks - 1e-9) * barTicks;

/** The notes that begin between two ticks of the launcher, each slot over and over from where it started. */
export function notesOfRuns(runs: readonly Run[], from: number, to: number): PhraseNote[] {
  const out: PhraseNote[] = [];
  for (const { slot, from: start, to: end = Infinity } of runs) {
    const [a, b] = [Math.max(from, start), Math.min(to, end)];
    for (let pass = Math.max(0, Math.floor((a - start) / slot.lengthTicks)); start + pass * slot.lengthTicks < b; pass++) {
      const offset = start + pass * slot.lengthTicks;
      for (const n of slot.notes) {
        const tick = offset + n.tick;
        if (tick >= a && tick < b) {
          out.push({ ...n, tick, durationTicks: Math.min(n.durationTicks, end - tick) });
        }
      }
    }
  }
  return out;
}

/** Starts a slot (or, with none, silence) in a column at a tick: what plays there stops at that tick. */
export function launch(runs: readonly Run[], at: number, scene: number, slot?: Slot): Run[] {
  const cut = runs.filter((r) => r.from < at).map((r) => ({ ...r, to: Math.min(r.to ?? Infinity, at) }));
  return slot ? [...cut, { scene, slot, from: at }] : cut;
}

/** What was launched while recording, from `start` (a bar line) on, until `end`: per column its runs, and each launch and stop. */
export interface Recording {
  start: number;
  end: number;
  runs: ReadonlyMap<string, readonly Run[]>;
  /** `scene` -1: a stop. */
  events: readonly { at: number; scene: number; trackIds?: readonly string[] }[];
}

/** A recorded jam from its start on: a clip for each run of a column, and a part for each scene launched, with a stop ending one. */
export function jamOf({ start, end, runs, events }: Recording) {
  const clips = new Map<string, { scene: number; startTick: number; lengthTicks: number; notes: PhraseNote[] }[]>();
  for (const [trackId, column] of runs) {
    const laid = column.flatMap((run) => {
      const [a, b] = [Math.max(start, run.from), Math.min(end, run.to ?? end)];
      const notes = a < b ? notesOfRuns([run], a, b).map((n) => ({ ...n, tick: n.tick - a })) : [];
      return notes.length ? [{ scene: run.scene, startTick: a - start, lengthTicks: b - a, notes }] : [];
    });
    if (laid.length) {
      clips.set(trackId, laid);
    }
  }
  const parts: { scene: number; startTick: number; endTick: number }[] = [];
  const marks = events.filter((e) => e.at < end && (e.scene >= 0 || !e.trackIds)).map((e) => ({ ...e, at: Math.max(e.at, start) - start }));
  marks.forEach(({ at, scene }, i) => {
    const last = parts.at(-1);
    if (last?.endTick === at && last.scene === scene) {
      // the same scene again: one part
      last.endTick = marks[i + 1]?.at ?? end - start;
    } else if (scene >= 0) {
      parts.push({ scene, startTick: at, endTick: marks[i + 1]?.at ?? end - start });
    }
  });
  return { clips, parts: parts.filter((p) => p.endTick > p.startTick) };
}
