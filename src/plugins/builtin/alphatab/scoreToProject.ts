import type { model } from '@coderline/alphatab';
import { DYNAMICS, gmFamily, GM_DRUMS, type Articulation, type Project, type ServiceMap } from '@/plugin-api';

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
  ...DYNAMICS.map((d) => d.velocity),
  11: 124,
  12: 126,
  13: 127,
};
/** What an accent adds to how hard a note is played (alphaTab: 1 accent, 2 heavy; 3, tenuto, is none). */
const ACCENTS: Record<number, number> = { 1: 1.2, 2: 1.35 };
/** GM programs of basses: 32–39. */
const isBass = (program: number) => program >= 32 && program <= 39;
const pitchClass = (n: number) => ((n % 12) + 12) % 12;
/** Plain text: alphaTab's MusicXML reader turns spaces into no-break spaces. */
const text = (value: string) => value.replace(/\s+/g, ' ').trim();

/**
 * alphaTab's `Score` → a Tonwerk `Project` (MASTERPLAN 5.4). Stringed tracks become tab tracks (measures, beats,
 * strings and frets, techniques); the rest (piano, drums …) become instrument tracks with notes in ticks – alphaTab
 * counts 960 ticks per quarter like we do. Tempo, meter and key changes, chords and words come along. Differences to keep in mind:
 * alphaTab counts strings from 1 = lowest and lists the tuning highest first; we count from 0 = lowest, lowest first.
 * shortcut: only the first staff and the first two voices of a tab are taken – Guitar Pro shows no more.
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
    // a pick-up bar is as long as its notes: a short bar of its own
    const short = bar.isAnacrusis ? (bar.calculateDuration() * bar.timeSignatureDenominator) / (4 * project.ppq) : 0;
    if (
      !previous ||
      short ||
      previous.isAnacrusis ||
      previous.timeSignatureNumerator !== bar.timeSignatureNumerator ||
      previous.timeSignatureDenominator !== bar.timeSignatureDenominator
    ) {
      project.meterMap.push({
        bar: index,
        numerator: Number.isInteger(short) && short ? short : bar.timeSignatureNumerator,
        denominator: bar.timeSignatureDenominator,
      });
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

  const chords = score.tracks.flatMap((track) =>
    track.staves
      .flatMap(beatsOf)
      .flatMap((beat) => (beat.chord?.name ? [{ tick: beat.absolutePlaybackStart, chord: beat.chord.name }] : [])),
  );
  if (chords.length) {
    // two parts may name the same chord: the first part's counts
    project.chords = [...new Map(chords.reverse().map((c) => [c.tick, c])).values()].sort((a, b) => a.tick - b.tick);
  }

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
    // Guitar Pro files give a piano strings too, but show no tab for it
    const plucked = staff.showTablature || ['guitar', 'bass'].includes(gmFamily(info.program));
    if (plucked && staff.isStringed && !staff.isPercussion && staff.tuning.length) {
      const tab = build.newTrack('tab', common.name, index) as TabTrack;
      return {
        ...tab,
        ...common,
        instrument: isBass(info.program) ? 'bass' : 'guitar',
        tuning: [...staff.tuning].reverse(),
        capo: staff.capo,
        sound: { gmProgram: info.program },
        measures: staff.bars.map(({ voices: [first, second] }) => ({
          beats: (first?.beats ?? []).map(tabBeat),
          ...(second?.beats.some((beat) => beat.notes.length) && { second: second.beats.map(tabBeat) }),
        })),
      } satisfies TabTrack;
    }
    const instrument = build.newTrack('instrument', common.name, index) as InstrumentTrack;
    // a tied note lengthens the one it is tied to: one note, not a new stroke
    const made = new Map<model.Note, InstrumentTrack['clips'][number]['notes'][number]>();
    const lyrics = track.staves.flatMap(beatsOf).flatMap((beat) =>
      (beat.lyrics ?? []).flatMap((line, v) => {
        const words = text(line);
        // as our lyrics are kept: a space ends a word, a syllable that goes on has none
        const said = words.endsWith('-') ? words.slice(0, -1) : `${words} `;
        return words ? [{ tick: beat.absolutePlaybackStart, text: said, ...(v && { verse: v + 1 }) }] : [];
      }),
    );
    // a piano: the right hand on the upper staff, the left on the one below
    const notes = track.staves.flatMap((part, i) => {
      const articulation = articulationsOf(part);
      const hand = track.staves.length > 1 && !staff.isPercussion ? { hand: i ? ('left' as const) : ('right' as const) } : {};
      return part.bars.flatMap((bar) =>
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
                velocity: Math.min(127, Math.round((VELOCITIES[note.dynamics] ?? 92) * (ACCENTS[note.accentuated] ?? 1))),
                ...articulation(note),
                ...hand,
              };
              made.set(note, written);
              return [written];
            }),
          ),
        ),
      );
    });
    return {
      ...instrument,
      ...common,
      instrument: staff.isPercussion ? { instrumentId: GM_DRUMS } : { gmProgram: info.program },
      ...(lyrics.length ? { lyrics: lyrics.sort((a, b) => a.tick - b.tick) } : {}),
      clips: [{ id: crypto.randomUUID(), startTick: 0, lengthTicks: endTick, notes }],
    } satisfies InstrumentTrack;
  });
  return project;
}

/** The beats of a staff's first voice, in order. */
const beatsOf = (staff: model.Staff) => staff.bars.flatMap((bar) => bar.voices[0]?.beats ?? []);

/**
 * How the notes of a staff are played: staccato by its dot, legato below a slur (all but its last note) and for
 * hammer-ons, pizzicato from the word "pizz." to "arco".
 */
function articulationsOf(staff: model.Staff): (note: model.Note) => { articulation?: Articulation } {
  if (staff.isPercussion) {
    return () => ({});
  }
  const beats = staff.bars.flatMap((bar) => bar.voices.flatMap((voice) => voice.beats));
  const words = beats
    .flatMap((beat) => {
      const plucked = playedWith(beat.text ?? '');
      return plucked === undefined ? [] : [{ tick: beat.absolutePlaybackStart, plucked }];
    })
    // the last word first: the one that counts is the first found
    .sort((a, b) => b.tick - a.tick);
  // a slur names its first and its last note; those between are found by voice and time
  const slurs = beats.flatMap((beat) =>
    beat.notes.flatMap(({ slurDestination: last }) =>
      last ? [{ voice: beat.voice.index, from: beat.absolutePlaybackStart, to: last.beat.absolutePlaybackStart }] : [],
    ),
  );
  return (note) => {
    const { beat } = note;
    const tick = beat.absolutePlaybackStart;
    if (words.find((w) => w.tick <= tick)?.plucked) {
      return { articulation: 'pizzicato' };
    }
    if (note.isStaccato) {
      return { articulation: 'staccato' };
    }
    const slurred = slurs.some((s) => s.voice === beat.voice.index && s.from <= tick && tick < s.to);
    return slurred || beat.isLegatoOrigin || note.isHammerPullOrigin ? { articulation: 'legato' } : {};
  };
}
/** What a word in the score says about the strings: plucked, bowed again, or nothing. */
const playedWith = (word: string) => (/^\s*pizz/i.test(word) ? true : /^\s*arco/i.test(word) ? false : undefined);

/** Note values: whole (1) … sixty-fourth (64); longer and shorter ones are clamped to that range. */
const durationOf = (duration: number) => Math.min(64, Math.max(1, duration));

function tabBeat(beat: model.Beat): TabBeat {
  return {
    duration: durationOf(beat.duration),
    dots: beat.dots,
    ...(beat.hasTuplet && { tuplet: [beat.tupletNumerator, beat.tupletDenominator] }),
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
