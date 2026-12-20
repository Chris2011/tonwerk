import type { DeepReadonly } from 'vue';
import { songEnd } from './songEnd';
import { timelineOf } from './timeline';
import type { Project } from './types';

/** A stretch of the song that belongs together: a section, or eight bars where there is none. */
export interface Part {
  startTick: number;
  endTick: number;
  /** Of the section; a part without one is named by its bars (zero-based, the last not in it). */
  name?: string;
  bars: [number, number];
}

const PART_BARS = 8;

/** The parts of a song up to `end`: its sections, and eight bars at a time between and after them. */
export function partsOf(project: DeepReadonly<Pick<Project, 'ppq' | 'tempoMap' | 'meterMap' | 'sections'>>, end: number): Part[] {
  const timeline = timelineOf(project);
  const parts: Part[] = [];
  const bar = (tick: number) => timeline.bar(tick - 1) + 1;
  let at = 0;
  const upTo = (tick: number) => {
    while (at < tick) {
      const first = timeline.bar(at);
      const endTick = Math.min(tick, timeline.barStart(first + PART_BARS));
      parts.push({ startTick: at, endTick, bars: [first, bar(endTick)] });
      at = endTick;
    }
  };
  for (const { name, startTick, endTick } of project.sections) {
    upTo(startTick);
    parts.push({ name, startTick, endTick, bars: [timeline.bar(startTick), bar(endTick)] });
    at = endTick;
  }
  upTo(end);
  return parts;
}

/** The parts of a song as far as it goes. `info`: an audio source's rate (`audio.store`). */
export const songParts = async (project: DeepReadonly<Project>, info: Parameters<typeof songEnd>[1]): Promise<Part[]> =>
  partsOf(project, await songEnd(project, info));
