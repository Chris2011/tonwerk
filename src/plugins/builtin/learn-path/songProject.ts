import { GM_DRUMS, PPQ, type Project, type ServiceMap } from '@/plugin-api';
import type { Groove } from './types';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type InstrumentTrack = Extract<Project['tracks'][number], { kind: 'instrument' }>;

/** General MIDI programs (counted from 0) of the lessons' instruments: what the melody track is played as. */
const PROGRAMS: Record<string, number> = { piano: 0, guitar: 24, ukulele: 24, bass: 33, banjo: 105, voice: 53 };
const MAJOR_CHORDS = [
  [0, 4, 7], // I
  [5, 9, 0], // IV
  [7, 11, 2], // V
];
/** Quarter notes a bar: the lessons' songs are in 4/4. */
const BEATS = 4;
const pc = (midi: number) => ((midi % 12) + 12) % 12;
const MAJOR = [0, 2, 4, 5, 7, 9, 11];

/**
 * The major key of a melody, as a tonic pitch class: the key that holds the most of its notes, then the one whose
 * tonic triad holds the most (a line may end off the tonic: Ode to Joy's first line ends on the second).
 */
export function keyOf(notes: readonly number[]): number {
  const score = (tonic: number) =>
    notes.filter((n) => MAJOR.includes(pc(n - tonic))).length * 1000 + notes.filter((n) => [0, 4, 7].includes(pc(n - tonic))).length;
  return Array.from({ length: 12 }, (_, tonic) => tonic).reduce((best, tonic) => (score(tonic) > score(best) ? tonic : best));
}

/**
 * A lesson's song as a project to play along (MASTERPLAN 7.5b): the melody (MIDI notes, a quarter each) on the
 * lesson's instrument, and a backing of our own – a chord a bar, I, IV or V of the key, whichever holds the most of the
 * bar's notes (on a tie the one with the bar's last note, then the first), as a held triad below the melody, in the melody's key (`keyOf`).
 */
export function songProject(
  notes: readonly number[],
  {
    title,
    names,
    instrument = 'piano',
    bpm = 80,
  }: { title: string; names: { melody: string; backing: string }; instrument?: string; bpm?: number },
  build: Build,
): Project {
  const project = build.newProject(title);
  project.tempoMap = [{ tick: 0, bpm }];
  const tonic = keyOf(notes);
  const bars = Math.ceil(notes.length / BEATS);
  const length = bars * BEATS * PPQ;
  const melody = {
    ...(build.newTrack('instrument', names.melody, 0) as InstrumentTrack),
    instrument: { gmProgram: PROGRAMS[instrument] ?? 0 },
    clips: [
      {
        id: crypto.randomUUID(),
        startTick: 0,
        lengthTicks: length,
        notes: notes.map((pitch, i) => ({ tick: i * PPQ, durationTicks: PPQ, pitch, velocity: 90 })),
      },
    ],
  };
  // the chord's root sits an octave or more below the lowest melody note, in the octave from C3
  const root = 48 + tonic;
  const chords = Array.from({ length: bars }, (_, bar) => {
    const heard = notes.slice(bar * BEATS, (bar + 1) * BEATS).map((n) => pc(n - tonic));
    // on a tie, the chord that holds the bar's last note: where the line is heading
    const fit = (chord: number[]) => heard.filter((n) => chord.includes(n)).length + (chord.includes(heard.at(-1)!) ? 0.5 : 0);
    const chord = MAJOR_CHORDS.reduce((best, c) => (fit(c) > fit(best) ? c : best));
    // the root of IV and V below the tonic's root keeps the backing low and close
    const base = root + (chord[0]! > 4 ? chord[0]! - 12 : chord[0]!);
    return [0, chord[1]! - chord[0]!, chord[2]! - chord[0]!].map((step) => ({
      tick: bar * BEATS * PPQ,
      durationTicks: BEATS * PPQ,
      pitch: base + ((step + 12) % 12),
      velocity: 60,
    }));
  });
  const backing = {
    ...(build.newTrack('instrument', names.backing, 1) as InstrumentTrack),
    instrument: { gmProgram: 0 },
    clips: [{ id: crypto.randomUUID(), startTick: 0, lengthTicks: length, notes: chords.flat() }],
  };
  project.tracks = [melody, backing];
  return project;
}

/** General MIDI drum notes of the grooves' drums: bass drum, snare, closed hi-hat. */
const DRUM_NOTES = { kick: 36, snare: 38, hihat: 42 } as const;

/** A drum groove as a project to play along: one drum track, the bar `bars` times, at its tempo (80 by default). */
export function grooveProject({ hits, bars, bpm = 80 }: Groove, { title, name }: { title: string; name: string }, build: Build): Project {
  const project = build.newProject(title);
  project.tempoMap = [{ tick: 0, bpm }];
  const notes = Array.from({ length: bars }, (_, bar) =>
    (Object.keys(DRUM_NOTES) as (keyof typeof DRUM_NOTES)[]).flatMap((drum) =>
      (hits[drum] ?? []).map((beat) => ({
        tick: Math.round((bar * BEATS + beat) * PPQ),
        durationTicks: PPQ / 4,
        pitch: DRUM_NOTES[drum],
        velocity: drum === 'hihat' ? 70 : 100,
      })),
    ),
  )
    .flat()
    .sort((a, b) => a.tick - b.tick || a.pitch - b.pitch);
  const drums = {
    ...(build.newTrack('instrument', name, 0) as InstrumentTrack),
    instrument: { instrumentId: GM_DRUMS },
    clips: [{ id: crypto.randomUUID(), startTick: 0, lengthTicks: bars * BEATS * PPQ, notes }],
  };
  project.tracks = [drums];
  return project;
}
