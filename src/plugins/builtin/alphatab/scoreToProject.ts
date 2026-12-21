import type { model } from '@coderline/alphatab';
import { GM_DRUMS, type Project, type ServiceMap } from '@/plugin-api';

type Formats = ServiceMap['formats'];
type Track = Project['tracks'][number];
type TabTrack = Extract<Track, { kind: 'tab' }>;
type InstrumentTrack = Extract<Track, { kind: 'instrument' }>;
type TabBeat = TabTrack['measures'][number]['beats'][number];
type TabTechnique = NonNullable<TabBeat['notes'][number]['techniques']>[number];

/** How the project knows where it came from. */
export interface ScoreSource {
  importer: string;
  fileName?: string;
}

/** alphaTab's dynamics (pppppp … ffffff) as MIDI velocities. */
const VELOCITIES: Record<number, number> = {
  10: 8,
  9: 12,
  8: 16,
  0: 24,
  1: 36,
  2: 50,
  3: 64,
  4: 78,
  5: 92,
  6: 106,
  7: 118,
  11: 124,
  12: 126,
  13: 127,
};
/** GM programs of basses: 32–39. */
const isBass = (program: number) => program >= 32 && program <= 39;
const pitchClass = (n: number) => ((n % 12) + 12) % 12;
/** Plain text: alphaTab's MusicXML reader turns spaces into no-break spaces. */
const text = (value: string) => value.replace(/\s+/g, ' ').trim();

/**
 * alphaTab's `Score` → a Tonwerk `Project` (MASTERPLAN 5.4). Stringed tracks become tab tracks (measures, beats,
 * strings and frets, techniques); the rest (piano, drums …) become instrument tracks with notes in ticks – alphaTab
 * counts 960 ticks per quarter like we do. Tempo, meter and key changes come along. Differences to keep in mind:
 * alphaTab counts strings from 1 = lowest and lists the tuning highest first; we count from 0 = lowest, lowest first.
 * shortcut: only the first staff and, for tabs, the first voice are taken – enough to play along; take more with
 * the notation editor (P9).
 */
export function scoreToProject(score: model.Score, build: Pick<Formats, 'newProject' | 'newTrack'>, source: ScoreSource): Project {
  const project = build.newProject(text(score.title) || source.fileName || 'Song');
  project.artist = text(score.artist) || undefined;
  project.meta.source = { importer: source.importer, fileName: source.fileName };

  const masterBars = score.masterBars;
  project.tempoMap = [{ tick: 0, bpm: score.tempo }];
  project.meterMap = [];
  project.keyMap = [];
  masterBars.forEach((bar, index) => {
    const previous = masterBars[index - 1];
    if (
      !previous ||
      previous.timeSignatureNumerator !== bar.timeSignatureNumerator ||
      previous.timeSignatureDenominator !== bar.timeSignatureDenominator
    ) {
      project.meterMap.push({ bar: index, numerator: bar.timeSignatureNumerator, denominator: bar.timeSignatureDenominator });
    }
    if (!previous || previous.keySignature !== bar.keySignature || previous.keySignatureType !== bar.keySignatureType) {
      const majorTonic = pitchClass(bar.keySignature * 7);
      const minor = (bar.keySignatureType as number) === 1;
      project.keyMap.push({ tick: bar.start, tonic: minor ? pitchClass(majorTonic + 9) : majorTonic, mode: minor ? 'minor' : 'major' });
    }
    for (const automation of bar.tempoAutomations) {
      const tick = Math.round(bar.start + automation.ratioPosition * bar.calculateDuration());
      project.tempoMap = [...project.tempoMap.filter((t) => t.tick !== tick), { tick, bpm: automation.value }];
    }
  });
  project.tempoMap.sort((a, b) => a.tick - b.tick);
  const last = masterBars.at(-1);
  const endTick = last ? last.start + last.calculateDuration() : 0;

  project.tracks = score.tracks.map((track, index) => {
    const staff = track.staves[0]!;
    const info = track.playbackInfo;
    const common = {
      name: text(track.name) || `Track ${index + 1}`,
      mute: info.isMute,
      solo: info.isSolo,
      // alphaTab's volume runs 0–16 with 15 as the usual full level; its balance 0–16 with 8 in the middle.
      volumeDb: info.volume <= 0 ? -60 : Math.round(20 * Math.log10(info.volume / 15) * 10) / 10,
      pan: (info.balance - 8) / 8,
    };
    if (staff.isStringed && !staff.isPercussion && staff.tuning.length) {
      const tab = build.newTrack('tab', common.name, index) as TabTrack;
      return {
        ...tab,
        ...common,
        instrument: isBass(info.program) ? 'bass' : 'guitar',
        tuning: [...staff.tuning].reverse(),
        capo: staff.capo,
        sound: { gmProgram: info.program },
        measures: staff.bars.map((bar) => ({ beats: (bar.voices[0]?.beats ?? []).map(tabBeat) })),
      } satisfies TabTrack;
    }
    const instrument = build.newTrack('instrument', common.name, index) as InstrumentTrack;
    // a tied note lengthens the one it is tied to: one note, not a new stroke
    const made = new Map<model.Note, InstrumentTrack['clips'][number]['notes'][number]>();
    const notes = staff.bars.flatMap((bar) =>
      bar.voices.flatMap((voice) =>
        voice.beats.flatMap((beat) =>
          beat.notes.flatMap((note) => {
            const origin = note.isTieDestination && note.tieOrigin ? made.get(note.tieOrigin) : undefined;
            if (origin) {
              origin.durationTicks = beat.absolutePlaybackStart + beat.playbackDuration - origin.tick;
              made.set(note, origin);
              return [];
            }
            const written = {
              tick: beat.absolutePlaybackStart,
              durationTicks: beat.playbackDuration,
              pitch: note.realValue,
              velocity: VELOCITIES[note.dynamics] ?? 92,
            };
            made.set(note, written);
            return [written];
          }),
        ),
      ),
    );
    return {
      ...instrument,
      ...common,
      instrument: staff.isPercussion ? { instrumentId: GM_DRUMS } : { gmProgram: info.program },
      clips: [{ id: crypto.randomUUID(), startTick: 0, lengthTicks: endTick, notes }],
    } satisfies InstrumentTrack;
  });
  return project;
}

/** Note values: whole (1) … sixty-fourth (64); longer and shorter ones are clamped to that range. */
const durationOf = (duration: number) => Math.min(64, Math.max(1, duration));

function tabBeat(beat: model.Beat): TabBeat {
  return {
    duration: durationOf(beat.duration),
    dots: beat.dots,
    rest: beat.isRest,
    // Lowest string first, whatever order the file kept them in (Guitar Pro 5 lists them from the top).
    notes: [...beat.notes]
      .sort((a, b) => a.string - b.string)
      .map((note) => {
        const techniques = techniquesOf(note);
        return { string: note.string - 1, fret: note.fret, ...(techniques.length ? { techniques } : {}) };
      }),
    ...(beat.chord?.name ? { chord: beat.chord.name } : {}),
  };
}

/** The playing techniques we model; alphaTab bends are in quarter tones. */
function techniquesOf(note: model.Note): TabTechnique[] {
  const bend = Math.max(0, ...(note.bendPoints ?? []).map((p) => p.value)) / 2;
  const FLAGS: [boolean, TabTechnique][] = [
    [note.isTieDestination, { type: 'tie' }],
    [note.isHammerPullOrigin, { type: 'hammer' }],
    [(note.slideOutType as number) !== 0, { type: 'slide' }],
    [(note.vibrato as number) !== 0, { type: 'vibrato' }],
    [note.isPalmMute, { type: 'palmMute' }],
    [note.isLetRing, { type: 'letRing' }],
    [note.isDead, { type: 'dead' }],
    [(note.harmonicType as number) !== 0, { type: 'harmonic' }],
    [bend > 0, { type: 'bend', semitones: bend }],
  ];
  return FLAGS.filter(([on]) => on).map(([, technique]) => technique);
}
