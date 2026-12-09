import { PPQ, type Project, type ServiceMap } from '@/plugin-api';
import type { ChordShape, ChordSong } from './types';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type InstrumentTrack = Extract<Project['tracks'][number], { kind: 'instrument' }>;

/** The guitar's strings in standard tuning, the lowest first. */
export const GUITAR_STRINGS = [
  { name: 'E', midi: 40 },
  { name: 'A', midi: 45 },
  { name: 'D', midi: 50 },
  { name: 'G', midi: 55 },
  { name: 'B', midi: 59 },
  { name: 'E', midi: 64 },
] as const;

/** What a chord shape sounds like: MIDI notes, the lowest string first. */
export const notesOf = ({ frets }: Pick<ChordShape, 'frets'>): number[] =>
  frets.flatMap((fret, i) => (fret === null ? [] : [GUITAR_STRINGS[i]!.midi + fret]));

/** General MIDI (counted from 0): the nylon guitar strums, a flute plays the melody. */
const GUITAR = 24;
const FLUTE = 73;

/** A song of chords as a project to play along: the guitar strums once a bar, a flute plays the melody as the backing. */
export function chordProject(
  { bars, beats, melody, bpm }: ChordSong,
  { title, names }: { title: string; names: { chords: string; melody: string } },
  parseNote: (name: string) => number | null | undefined,
  build: Build,
): Project {
  const project = build.newProject(title);
  project.tempoMap = [{ tick: 0, bpm }];
  project.meterMap = [{ bar: 0, numerator: beats, denominator: 4 }];
  const bar = beats * PPQ;
  let tick = 0;
  const tune = melody.flatMap(([name, length]) => {
    const at = tick;
    tick += length * PPQ;
    const pitch = name ? parseNote(name) : undefined;
    return pitch === null || pitch === undefined ? [] : [{ tick: at, durationTicks: length * PPQ, pitch, velocity: 80 }];
  });
  const strums = bars.flatMap((shape, i) =>
    shape ? notesOf(shape).map((pitch) => ({ tick: i * bar, durationTicks: bar, pitch, velocity: 90 })) : [],
  );
  const track = (name: string, index: number, gmProgram: number, notes: typeof strums): InstrumentTrack => ({
    ...(build.newTrack('instrument', name, index) as InstrumentTrack),
    instrument: { gmProgram },
    clips: [{ id: crypto.randomUUID(), startTick: 0, lengthTicks: bars.length * bar, notes }],
  });
  project.tracks = [track(names.chords, 0, GUITAR, strums), track(names.melody, 1, FLUTE, tune)];
  return project;
}
