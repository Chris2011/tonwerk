import { GM_DRUMS, gmFamily, type Fret, type Project, type Track } from '@/plugin-api';
import { tabBeatTicks, timelineOf } from '@/plugin-api';

/** The drums a drum target or a hit names (ADR-005); other percussion is not played along. */
export type Drum = 'kick' | 'snare' | 'hihat' | 'tom' | 'cymbal';
/** General MIDI drum notes → the drum they are played as. */
const GM_DRUM: Record<number, Drum> = {
  35: 'kick',
  36: 'kick',
  37: 'snare',
  38: 'snare',
  39: 'snare',
  40: 'snare',
  42: 'hihat',
  44: 'hihat',
  46: 'hihat',
  41: 'tom',
  43: 'tom',
  45: 'tom',
  47: 'tom',
  48: 'tom',
  50: 'tom',
  49: 'cymbal',
  51: 'cymbal',
  52: 'cymbal',
  53: 'cymbal',
  55: 'cymbal',
  57: 'cymbal',
  59: 'cymbal',
};
export const drumOf = (note: number): Drum | undefined => GM_DRUM[note];
/** The drums in the order of their lanes: from the foot (kick) up to the cymbals. */
export const DRUMS: readonly Drum[] = ['kick', 'snare', 'hihat', 'tom', 'cymbal'];

/** What the player has to play, in song time. */
export type Target = {
  /** Its place in the list, 0 … n-1. */
  id: number;
  time: number;
  duration: number;
  /** Zero-based bar, for "practise these bars". */
  bar: number;
  /** The section it lies in (intro, verse …), if the song has sections. */
  section?: string;
  /** Where its notes are played, as written in a tab track; other tracks leave it to the view (`placeOnStrings`). */
  frets?: Fret[];
} & ({ kind: 'note'; pitch: number } | { kind: 'chord'; pitches: number[] } | { kind: 'hit'; drum: Drum });

/** General MIDI's voices: choir "aahs", voice "oohs", synth voice (counted from 0). */
const VOICES = [52, 53, 54];

/**
 * What a track is played with: its instrument family (`guitar`, `piano` …), `drums`, `voice` (it has words, or a voice
 * sound), or undefined (nothing to play).
 */
export function laneOf(track: Track): string | undefined {
  if (track.kind === 'tab') {
    return track.instrument;
  }
  if (
    track.kind === 'instrument' &&
    (track.lyrics?.length || ('gmProgram' in track.instrument && VOICES.includes(track.instrument.gmProgram)))
  ) {
    return 'voice';
  }
  if (track.kind === 'instrument') {
    const ref = track.instrument;
    return 'gmProgram' in ref ? gmFamily(ref.gmProgram) : ref.instrumentId === GM_DRUMS ? 'drums' : undefined;
  }
  return undefined;
}

type TrackNote = { tick: number; duration: number; pitch: number; place?: Fret };

/**
 * Notes of a track on the tick line: `pitch` is the MIDI note (or the drum note), `place` where a tab plays it. Ties and
 * dead notes are left out.
 */
function notesOf(track: Track, ppq: number): TrackNote[] {
  /** The beats of a voice, each with its tick. */
  const timed = <B extends Parameters<typeof tabBeatTicks>[0]>(beats: readonly B[], from: number) => {
    let tick = from;
    return beats.map((beat) => {
      const at: [number, B] = [tick, beat];
      tick += tabBeatTicks(beat, ppq);
      return at;
    });
  };
  if (track.kind === 'instrument') {
    return track.clips.flatMap((clip) =>
      clip.notes.map((n) => ({ tick: clip.startTick + n.tick, duration: n.durationTicks, pitch: n.pitch })),
    );
  }
  if (track.kind !== 'tab') {
    return [];
  }
  const notes: TrackNote[] = [];
  let start = 0;
  for (const measure of track.measures) {
    let end = start;
    for (const [tick, beat] of [measure.beats, measure.second ?? []].flatMap((voice) => timed(voice, start))) {
      const length = tabBeatTicks(beat, ppq);
      if (!beat.rest) {
        for (const note of beat.notes) {
          const skipped = note.techniques?.some((t) => t.type === 'tie' || t.type === 'dead');
          if (!skipped) {
            notes.push({
              tick,
              duration: length,
              pitch: track.tuning[note.string]! + track.capo + note.fret,
              place: { string: note.string, fret: note.fret },
            });
          }
        }
      }
      end = Math.max(end, tick + length);
    }
    start = end;
  }
  return notes;
}

/**
 * The targets of one track, sorted by time: notes starting together are one chord, a drum track gives one hit per
 * drum. Built from the model only (ADR-005), never from a player's types.
 */
export function targetsOf(project: Project, trackId: string): Target[] {
  const track = project.tracks.find((t) => t.id === trackId);
  if (!track) {
    return [];
  }
  const timeline = timelineOf(project);
  const drums = laneOf(track) === 'drums';
  const byTick = new Map<number, TrackNote[]>();
  for (const note of notesOf(track, project.ppq)) {
    byTick.set(note.tick, [...(byTick.get(note.tick) ?? []), note]);
  }
  const sectionAt = (tick: number) => project.sections.find((s) => tick >= s.startTick && tick < s.endTick)?.id;
  // without the id yet (Omit spread over each kind, so a note keeps its `pitch`)
  const targets: (Target extends infer T ? (T extends unknown ? Omit<T, 'id'> : never) : never)[] = [];
  for (const tick of [...byTick.keys()].sort((a, b) => a - b)) {
    const notes = byTick.get(tick)!;
    const time = timeline.ms(tick);
    const longest = Math.max(...notes.map((n) => n.duration));
    const places = notes.flatMap((n) => n.place ?? []);
    const base = {
      time,
      duration: timeline.ms(tick + longest) - time,
      bar: timeline.bar(tick),
      section: sectionAt(tick),
      ...(places.length ? { frets: places } : {}),
    };
    if (drums) {
      const hits = [...new Set(notes.flatMap((n) => drumOf(n.pitch) ?? []))];
      targets.push(...hits.map((drum) => ({ ...base, kind: 'hit' as const, drum })));
    } else {
      const pitches = [...new Set(notes.map((n) => n.pitch))].sort((a, b) => a - b);
      targets.push(pitches.length === 1 ? { ...base, kind: 'note', pitch: pitches[0]! } : { ...base, kind: 'chord', pitches });
    }
  }
  return targets.map((target, id) => ({ ...target, id }) as Target);
}
