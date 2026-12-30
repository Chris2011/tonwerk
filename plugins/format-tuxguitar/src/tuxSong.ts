import { GM_DRUMS, PPQ, type Note, type Project, type ServiceMap } from '@/plugin-api';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type Track = Project['tracks'][number];
type InstrumentTrack = Extract<Track, { kind: 'instrument' }>;
type TabTrack = Extract<Track, { kind: 'tab' }>;
export type Technique = NonNullable<TabTrack['measures'][number]['beats'][number]['notes'][number]['techniques']>[number];

/** A song as both TuxGuitar formats hold it – the binary one of 1.x and the XML of 2 – before it becomes a project. */
export interface TuxSong {
  name: string;
  artist: string;
  /** Per measure. */
  headers: { numerator: number; denominator: number; tempo: number }[];
  tracks: TuxTrack[];
}
export interface TuxTrack {
  name: string;
  program: number;
  drums: boolean;
  /** MIDI notes of the strings, highest first (TuxGuitar's string 1 is the highest). */
  strings: number[];
  /** The capo (TuxGuitar's "offset"). */
  capo: number;
  /** The key of the first measure: fifths, sharps positive. */
  fifths: number;
  measures: { beats: TuxBeat[] }[];
}
export interface TuxBeat {
  /** Note value: 1 whole … 64. */
  value: number;
  dots: number;
  /** Tuplet: `enters` notes in the time of `times`. */
  enters: number;
  times: number;
  notes: { string: number; fret: number; velocity: number; tied: boolean; techniques: Technique[] }[];
}

/** GM programs of guitars and basses: their parts open as tabs, the rest as notes. */
const onStrings = (program: number) => program >= 24 && program <= 39;
const ticksOf = (b: TuxBeat) => Math.round(((PPQ * 4) / b.value) * (2 - 1 / 2 ** b.dots) * (b.times / b.enters));

/**
 * A TuxGuitar song as a Tonwerk `Project`: tempo and meter per measure, the key; guitars and basses as tabs (strings,
 * frets, ties and techniques), drums as the General MIDI kit, the rest as notes from string and fret.
 * shortcut: the first voice only; lyrics and chords are not read.
 */
export function toProject(song: TuxSong, build: Build, source: { importer: string; fileName?: string }): Project {
  const project = build.newProject(song.name || source.fileName?.replace(/\.[^.]+$/, '') || 'Song');
  project.artist = song.artist || undefined;
  project.meta.source = { importer: source.importer, fileName: source.fileName };
  project.tempoMap = [];
  project.meterMap = [];
  const starts: number[] = [];
  let at = 0;
  song.headers.forEach(({ numerator, denominator, tempo }, bar) => {
    const before = project.meterMap.at(-1);
    if (!before || before.numerator !== numerator || before.denominator !== denominator) {
      project.meterMap.push({ bar, numerator, denominator });
    }
    if (project.tempoMap.at(-1)?.bpm !== tempo) {
      project.tempoMap.push({ tick: at, bpm: tempo });
    }
    starts.push(at);
    at += (numerator * PPQ * 4) / denominator;
  });
  if (!project.tempoMap.length) {
    project.tempoMap = [{ tick: 0, bpm: 120 }];
  }
  if (!project.meterMap.length) {
    project.meterMap = [{ bar: 0, numerator: 4, denominator: 4 }];
  }
  const fifths = song.tracks[0]?.fifths ?? 0;
  project.keyMap = [{ tick: 0, tonic: (((fifths * 7) % 12) + 12) % 12, mode: 'major' }];

  project.tracks = song.tracks.map((track, index) => {
    const name = track.name || `Track ${index + 1}`;
    if (onStrings(track.program) && !track.drums) {
      const tab = build.newTrack('tab', name, index) as TabTrack;
      return {
        ...tab,
        name,
        instrument: track.program >= 32 ? 'bass' : 'guitar',
        tuning: [...track.strings].reverse(),
        capo: track.capo,
        sound: { gmProgram: track.program },
        measures: track.measures.map((measure) => ({
          beats: measure.beats.map((beat) => ({
            duration: Math.min(64, Math.max(1, beat.value)),
            dots: beat.dots,
            ...(beat.enters !== beat.times && { tuplet: [beat.enters, beat.times] as [number, number] }),
            rest: !beat.notes.length,
            notes: beat.notes
              .map((n) => {
                const techniques = [...(n.tied ? [{ type: 'tie' as const }] : []), ...n.techniques];
                return { string: track.strings.length - n.string, fret: n.fret, ...(techniques.length ? { techniques } : {}) };
              })
              .sort((a, b) => a.string - b.string),
          })),
        })),
      } satisfies TabTrack;
    }
    const notes: Note[] = [];
    const held = new Map<number, Note>();
    track.measures.forEach((measure, bar) => {
      let tick = starts[bar] ?? 0;
      for (const beat of measure.beats) {
        const ticks = ticksOf(beat);
        for (const n of beat.notes) {
          const pitch = track.drums ? n.fret : (track.strings[n.string - 1] ?? 0) + n.fret;
          const before = n.tied ? held.get(pitch) : undefined;
          if (before) {
            before.durationTicks = tick + ticks - before.tick;
          } else {
            const note = { tick, durationTicks: ticks, pitch, velocity: n.velocity };
            notes.push(note);
            held.set(pitch, note);
          }
        }
        tick += ticks;
      }
    });
    const made = build.newTrack('instrument', name, index) as InstrumentTrack;
    return {
      ...made,
      name,
      instrument: track.drums ? { instrumentId: GM_DRUMS } : { gmProgram: track.program },
      clips: [
        { id: crypto.randomUUID(), startTick: 0, lengthTicks: at, notes: notes.sort((a, b) => a.tick - b.tick || a.pitch - b.pitch) },
      ],
    } satisfies InstrumentTrack;
  });
  return project;
}
