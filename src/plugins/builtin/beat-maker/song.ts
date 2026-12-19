import type { Timeline } from '@/plugin-api';
import { STEP, withFill, type DrumNote } from './steps';

/**
 * A beat through a song is nothing but clips, one after the other. Clips with the same name are the same beat as long as
 * their notes are the beat's – whole, cut short at the end of a part, or with its fill – so a change reaches all of them,
 * and a clip edited by itself (in the piano roll) is left alone.
 */
export interface BeatClip {
  id?: string;
  /** A, B, C …; none is A. */
  name?: string;
  startTick: number;
  lengthTicks: number;
  notes: readonly Readonly<DrumNote>[];
}
/** A stretch of the song with one beat: a section, or eight bars where there is none. */
export interface Part {
  startTick: number;
  endTick: number;
  /** Of the section; a part without one is named by its bars (zero-based, the last not in it). */
  name?: string;
  bars: [number, number];
}

const PART_BARS = 8;
/** Longer clips are not beats but music of their own (an imported drum track): they stay as they are. */
const LONGEST = 32 * STEP;
export const nameOf = (clip: BeatClip) => clip.name ?? 'A';
const endOf = (clip: BeatClip) => clip.startTick + clip.lengthTicks;
const inOrder = <T extends BeatClip>(clips: readonly T[]) => [...clips].sort((a, b) => a.startTick - b.startTick);

/** The notes of a beat up to a length. */
const cut = (beat: BeatClip, length: number): DrumNote[] =>
  beat.notes.filter((n) => n.tick < length).map((n) => ({ ...n, durationTicks: Math.min(n.durationTicks, length - n.tick) }));

const written = (notes: BeatClip['notes']) =>
  notes
    .map((n) => [n.tick, n.pitch, n.durationTicks, n.velocity].join())
    .sort()
    .join(';');

/** How a clip plays a beat: as it is (or cut short), with the fill, or not at all. */
function formOf(clip: BeatClip, beat: BeatClip): 'plain' | 'fill' | undefined {
  if (nameOf(clip) !== nameOf(beat) || clip.lengthTicks > beat.lengthTicks) {
    return undefined;
  }
  const [has, plain] = [written(clip.notes), cut(beat, clip.lengthTicks)];
  return has === written(plain) ? 'plain' : has === written(withFill(plain, clip.lengthTicks)) ? 'fill' : undefined;
}

/** The beats of a track, one a name: the whole ones, not their fills and cut ends. */
export function beatsOf<T extends BeatClip>(clips: readonly T[]): T[] {
  const byName = new Map<string, T[]>();
  for (const clip of inOrder(clips).filter((c) => c.lengthTicks <= LONGEST)) {
    const same = byName.get(nameOf(clip)) ?? [];
    if (!same.some((c) => c.lengthTicks === clip.lengthTicks && written(c.notes) === written(clip.notes))) {
      same.push(clip);
    }
    byName.set(nameOf(clip), same);
  }
  return [...byName.values()]
    .map((same) => same.find((clip) => !same.some((other) => other !== clip && formOf(clip, other))) ?? same[0]!)
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
}

/** Whether the beats have fills. */
export function hasFills(clips: readonly BeatClip[]): boolean {
  const beats = beatsOf(clips);
  return clips.some((clip) => beats.some((beat) => formOf(clip, beat) === 'fill'));
}

/** A beat over and over from `start` to `end`, the last time cut to fit. */
function repeat(beat: BeatClip, start: number, end: number, fill: boolean): BeatClip[] {
  const out: BeatClip[] = [];
  for (let at = start; at < end; at += beat.lengthTicks) {
    const lengthTicks = Math.min(beat.lengthTicks, end - at);
    const notes = cut(beat, lengthTicks);
    const last = at + lengthTicks >= end;
    out.push({ name: nameOf(beat), startTick: at, lengthTicks, notes: fill && last ? withFill(notes, lengthTicks) : notes });
  }
  return out;
}

/** The parts of a song up to `end`: its sections, and eight bars at a time between and after them. */
export function partsOf(
  sections: readonly { name: string; startTick: number; endTick: number }[],
  end: number,
  timeline: Timeline,
): Part[] {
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
  for (const { name, startTick, endTick } of sections) {
    upTo(startTick);
    parts.push({ name, startTick, endTick, bars: [timeline.bar(startTick), bar(endTick)] });
    at = endTick;
  }
  upTo(end);
  return parts;
}

/** The name of the beat a part plays, if any. */
export const beatIn = (clips: readonly BeatClip[], { startTick, endTick }: Part): string | undefined => {
  const first = inOrder(clips).find((c) => c.lengthTicks <= LONGEST && c.startTick >= startTick && c.startTick < endTick);
  return first && nameOf(first);
};

/**
 * Parts filled with their beats (none: emptied), each with a fill at its end if wanted; longer clips stay, and the beat
 * rests there. Clips that begin where one of the same name did keep its id; `open` goes on to one of its name.
 */
export function arrange(
  clips: readonly BeatClip[],
  parts: readonly (Part & { beat?: BeatClip; fill: boolean })[],
  open: string,
): BeatClip[] {
  const within = (c: BeatClip) => c.lengthTicks <= LONGEST && parts.some((p) => c.startTick >= p.startTick && c.startTick < p.endTick);
  const gone = clips.filter(within);
  const stay = clips.filter((c) => !within(c));
  const fresh = parts
    .flatMap((p) => (p.beat ? repeat(p.beat, p.startTick, p.endTick, p.fill) : []))
    .filter((c) => !stay.some((s) => s.startTick < endOf(c) && endOf(s) > c.startTick))
    .map((c) => ({ ...c, id: gone.find((g) => g.startTick === c.startTick && nameOf(g) === nameOf(c))?.id }));
  const out = inOrder<BeatClip>([...stay, ...fresh]);
  return keepId(out, open, nameOf(clips.find((c) => c.id === open)!));
}

/** `id` on a clip again if it lost its own: the beat of that name, else the first there is. */
function keepId(clips: BeatClip[], id: string, name: string): BeatClip[] {
  if (clips.some((c) => c.id === id)) {
    return clips;
  }
  const beats = beatsOf(clips);
  const heir = beats.find((b) => nameOf(b) === name) ?? beats[0];
  return clips.map((c) => (c === heir ? { ...c, id } : c));
}

/**
 * The clips after a beat was changed in one of them: the same beat elsewhere changes with it. Longer or shorter, it is
 * laid out anew where it runs, between `breaks` (starts of parts); a beat that plays once only grows or shrinks.
 */
export function change(
  clips: readonly BeatClip[],
  id: string,
  notes: readonly DrumNote[],
  lengthTicks: number,
  breaks: readonly number[],
): BeatClip[] {
  const sorted = inOrder(clips);
  const old = sorted.find((c) => c.id === id)!;
  const next = { ...old, notes, lengthTicks };
  const forms = sorted.map((c) => (c === old ? 'plain' : formOf(c, old)));
  if (lengthTicks === old.lengthTicks || forms.filter(Boolean).length === 1) {
    return sorted.map((c, i) => {
      if (c === old || !forms[i]) {
        return c === old ? next : c;
      }
      const plain = cut(next, c.lengthTicks);
      return { ...c, notes: forms[i] === 'fill' ? withFill(plain, c.lengthTicks) : plain };
    });
  }
  const out: BeatClip[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (!forms[i]) {
      out.push(sorted[i]!);
      continue;
    }
    // a run: one right after the other, until a fill, a cut end or a new part
    const from = i;
    while (
      forms[i + 1] &&
      forms[i] === 'plain' &&
      sorted[i]!.lengthTicks === old.lengthTicks &&
      sorted[i + 1]!.startTick === endOf(sorted[i]!) &&
      !breaks.includes(sorted[i + 1]!.startTick)
    ) {
      i++;
    }
    const run = sorted.slice(from, i + 1);
    const laid = repeat(next, run[0]!.startTick, endOf(run.at(-1)!), forms[i] === 'fill');
    const here =
      run.includes(old) && laid.find((c) => c.lengthTicks === lengthTicks && c.startTick <= old.startTick && endOf(c) > old.startTick);
    if (here) {
      here.id = id;
    }
    // no room for a whole one where it is edited: there it plays longer than its part
    out.push(...(run.includes(old) && !here ? run.map((c) => (c === old ? next : c)) : laid));
  }
  return out;
}
