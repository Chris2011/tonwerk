import { GM_DRUMS, type ClipToLay, type PluginContext } from '@/plugin-api';
import type { Colour, TuneNote } from './harmony';
import type { Mood } from './places';
import type { Voice } from './tune';

type Song = ReturnType<PluginContext['project']['get']>;
type InstrumentTrack = Extract<Song['tracks'][number], { kind: 'instrument' }>;

/** What a clip says it was made from, until its notes are changed by hand. */
export const BY = 'songwriting';
export const LENGTHS = [0.5, 1, 2] as const;
export interface TuneAsked {
  words: string;
  mood?: Mood;
  voice?: Voice;
  /** Which of the tunes for these words; default: the one after that which is there. */
  take?: number;
}
export interface ChordsAsked {
  trackId?: string;
  /** Bars a chord lasts. */
  each?: number;
  colour?: Colour;
  /** Other ones than there are now. */
  other?: boolean;
}
export type How = Required<TuneAsked>;

export const ours = (clip: Pick<ClipToLay, 'made'>) => clip.made?.by === BY;
export const instrumentTracks = ({ tracks }: Song) => tracks.flatMap((t) => (t.kind === 'instrument' ? [t] : []));
/** The track that sings, as long as a clip on it is as it was made. */
export const singerOf = (song: Song) => instrumentTracks(song).find((t) => t.clips.some(ours));
/** How the tune that is there was made. */
export const howOf = (song: Song) => singerOf(song)?.clips.find(ours)?.made?.how as How | undefined;

export const notesOf = (track: InstrumentTrack): TuneNote[] =>
  track.clips.flatMap((c) =>
    c.notes
      .filter((n) => n.tick < c.lengthTicks)
      .map(({ tick, durationTicks, pitch }) => ({ tick: c.startTick + tick, durationTicks, pitch })),
  );

/** Tracks that may hold a tune – no drums, nothing the band or loops play – the one most like a tune first: one note at a time, and high. */
export function tunesOf(song: Song): InstrumentTrack[] {
  const like = (track: InstrumentTrack) => {
    const notes = notesOf(track);
    const moments = new Set(notes.map((n) => n.tick)).size;
    return (moments / notes.length) * 24 + notes.reduce((sum, n) => sum + n.pitch, 0) / notes.length / 2;
  };
  return instrumentTracks(song)
    .filter(
      (t) =>
        !('instrumentId' in t.instrument && t.instrument.instrumentId === GM_DRUMS) &&
        t.clips.some((c) => !c.made || ours(c)) &&
        notesOf(t).length,
    )
    .map((track) => ({ track, like: like(track) }))
    .sort((a, b) => b.like - a.like)
    .map(({ track }) => track);
}
