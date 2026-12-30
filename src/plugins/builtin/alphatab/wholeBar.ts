import { PPQ, tabBeatTicks, type Project } from '@/plugin-api';

type TabBeat = Extract<Project['tracks'][number], { kind: 'tab' }>['measures'][number]['beats'][number];

const rest = (duration: number, dots: number, tuplet?: [number, number]): TabBeat => ({
  duration,
  dots,
  rest: true,
  notes: [],
  ...(tuplet && { tuplet }),
});
const DURATIONS = [1, 2, 4, 8, 16, 32, 64];
/** Longest first. */
const STRAIGHT = DURATIONS.flatMap((duration) => [rest(duration, 1), rest(duration, 0)]);
const THIRDS = DURATIONS.map((duration) => rest(duration, 0, [3, 2]));
const SHORTEST = tabBeatTicks(rest(64, 0), PPQ);

/**
 * The beats of a tab's bar of `length` ticks, silent where nothing is written yet: a bar with none stops alphaTab, and in
 * formats without bar numbers a short one pulls everything after it forward.
 */
export function wholeBar(beats: readonly TabBeat[], length: number): TabBeat[] {
  const all = [...beats];
  let at = beats.reduce((sum, beat) => sum + tabBeatTicks(beat, PPQ), 0);
  while (length - at > 1) {
    // first to the end of the quarter, in thirds if a triplet stands there
    const room = at % PPQ ? Math.min(length - at, PPQ - (at % PPQ)) : length - at;
    const next = (Math.round(room) % SHORTEST ? THIRDS : STRAIGHT).find((r) => tabBeatTicks(r, PPQ) <= room + 0.01);
    if (!next) {
      break;
    }
    all.push({ ...next });
    at += tabBeatTicks(next, PPQ);
  }
  return all;
}
