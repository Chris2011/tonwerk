import { GM_DRUMS, timelineOf, wholeBar, type Lyric, type Note, type Project, type ServiceMap } from '@/plugin-api';
import type { Kind } from './sounds';

export type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type Track<K> = Extract<Project['tracks'][number], { kind: K }>;
export type TabBeat = Track<'tab'>['measures'][number]['beats'][number];

/** How long a note is: it counts for the next ones too, until another is given. */
export type Length = Pick<TabBeat, 'duration' | 'dots' | 'tuplet'>;

/** What is written on one line after the other: a hand, or a voice of a tab. */
export interface Voice {
  at: number;
  /** Where the bar began. */
  from: number;
  length: Length;
  velocity: number;
  beats: { at: number; beat: TabBeat }[];
  /** Notes tied over: by pitch, or for a tab the strings. */
  tied: Map<number, Note | undefined>;
  /** The notes of the last line, for the `words:` below it, and how many such lines they have: a verse each. */
  sung: number[];
  verses: number;
}
export interface Part {
  name: string;
  program?: number;
  kind?: Kind;
  tuning: readonly number[];
  instrument: string;
  capo: number;
  notes: Note[];
  lyrics: Lyric[];
  voices: Map<string, Voice>;
}

/** A bar of `R` has no beats of its own: how it is written depends on the time. */
const silent = (beats: TabBeat[]) => (beats.every((b) => b.rest) ? [] : beats);

/** The parts of a text as tracks, each to the end of the last bar of the song. */
export function toTracks(written: readonly Part[], project: Project, build: Build): Project['tracks'] {
  const timeline = timelineOf(project);
  const end = Math.max(1, ...written.flatMap((p) => [...p.voices.values()].map((v) => Math.round(v.at))));
  const bars = timeline.bar(end - 1) + 1;
  return written.map((p, index) => {
    const name = p.name || `Part ${index + 1}`;
    if (p.kind === 'tab') {
      const beatsOf = (id: string, bar: number) => {
        const [from, to] = [timeline.barStart(bar), timeline.barStart(bar + 1)];
        let beats: TabBeat[] = [];
        for (const { at, beat: next } of p.voices.get(id)?.beats.filter((b) => b.at >= from && b.at < to) ?? []) {
          beats = wholeBar(beats, at - from);
          beats.push(next);
        }
        return beats;
      };
      const track = build.newTrack('tab', name, index) as Track<'tab'>;
      return {
        ...track,
        name,
        instrument: p.instrument,
        tuning: [...p.tuning],
        capo: p.capo,
        sound: { gmProgram: p.program ?? (p.instrument === 'bass' ? 33 : 25) },
        measures: Array.from({ length: bars }, (_, bar) => {
          const second = beatsOf('second', bar);
          return {
            beats: wholeBar(silent(beatsOf('', bar)), timeline.barStart(bar + 1) - timeline.barStart(bar)),
            ...(second.some((b) => b.notes.length) && { second }),
          };
        }),
      };
    }
    const track = build.newTrack('instrument', name, index) as Track<'instrument'>;
    return {
      ...track,
      name,
      instrument: p.kind === 'drums' ? { instrumentId: GM_DRUMS } : { gmProgram: p.program ?? 0 },
      clips: [
        {
          id: crypto.randomUUID(),
          startTick: 0,
          lengthTicks: timeline.barStart(bars),
          notes: p.notes.sort((a, b) => a.tick - b.tick || a.pitch - b.pitch),
        },
      ],
      ...(p.lyrics.length && { lyrics: p.lyrics.sort((a, b) => a.tick - b.tick) }),
    };
  });
}
