import type * as AlphaTabModule from '@coderline/alphatab';
import type { model } from '@coderline/alphatab';
import {
  asHits,
  beatsOfBar,
  GM_DRUMS,
  gmFamily,
  handOf,
  isPiano,
  levelsOf,
  PPQ,
  snap,
  syllablesOf,
  twoHands,
  type Project,
  type TimedNote,
  wholeBar,
} from '@/plugin-api';

type AlphaTab = typeof AlphaTabModule;
type InstrumentTrack = Extract<Project['tracks'][number], { kind: 'instrument' }>;
type TabTrack = Extract<Project['tracks'][number], { kind: 'tab' }>;
type TabBeat = TabTrack['measures'][number]['beats'][number];
type TabNote = TabBeat['notes'][number];

/** Sixteenth notes: the grid MIDI notes snap to. */
const GRID = PPQ / 4;
/** Below this average pitch a part is written in the bass clef. */
const BASS_BELOW = 57;
const DRUM_CHANNEL = 9;

const isKit = (track: InstrumentTrack) => 'instrumentId' in track.instrument && track.instrument.instrumentId === GM_DRUMS;

/** A key as alphaTab writes it: sharps (positive) or flats (negative) of the major key, and major or minor. */
function keyOf(tonic: number, mode: 'major' | 'minor'): { sharps: number; minor: boolean } {
  const major = mode === 'minor' ? (tonic + 3) % 12 : tonic;
  const fifths = (major * 7) % 12;
  return { sharps: fifths > 6 ? fifths - 12 : fifths, minor: mode === 'minor' };
}

/** The bars of the song (start tick, length, meter) until every note has ended – at least `least`, and one. */
function barsOf(project: Project, end: number, least: number) {
  const bars: { start: number; length: number; numerator: number; denominator: number }[] = [];
  for (let start = 0; start < end || bars.length < Math.max(1, least);) {
    const meter = [...project.meterMap].reverse().find((m) => m.bar <= bars.length) ?? { numerator: 4, denominator: 4 };
    const length = (meter.numerator * PPQ * 4) / meter.denominator;
    bars.push({ start, length, numerator: meter.numerator, denominator: meter.denominator });
    start += length;
  }
  return bars;
}

const HANDS = ['right', 'left'] as const;

const notesOf = (track: InstrumentTrack, hand?: (typeof HANDS)[number]): TimedNote[] =>
  track.clips.flatMap((clip) =>
    clip.notes
      .filter((n) => !hand || handOf(n) === hand)
      .map((n) => ({
        start: clip.startTick + n.tick,
        end: clip.startTick + n.tick + n.durationTicks,
        pitch: n.pitch,
        velocity: n.velocity,
        ...(n.articulation && { articulation: n.articulation }),
      })),
  );

/** Ties, slides, bends … of a tab note, as alphaTab keeps them (the way back of `scoreToProject`). */
function techniques(m: AlphaTab['model'], note: model.Note, { techniques: written = [] }: TabNote): void {
  for (const technique of written) {
    switch (technique.type) {
      case 'tie':
        note.isTieDestination = true;
        break;
      case 'hammer':
      case 'pull':
        note.isHammerPullOrigin = true;
        break;
      case 'slide':
        note.slideOutType = m.SlideOutType.Shift;
        break;
      case 'vibrato':
        note.vibrato = m.VibratoType.Slight;
        break;
      case 'palmMute':
        note.isPalmMute = true;
        break;
      case 'letRing':
        note.isLetRing = true;
        break;
      case 'dead':
        note.isDead = true;
        break;
      case 'harmonic':
        note.harmonicType = m.HarmonicType.Natural;
        break;
      case 'bend':
        // alphaTab counts bends in quarter tones
        note.bendType = m.BendType.Bend;
        note.addBendPoint(new m.BendPoint(0, 0));
        note.addBendPoint(new m.BendPoint(60, Math.round(technique.semitones * 2)));
        break;
    }
  }
}

/**
 * A Tonwerk project as an alphaTab score: for the player (songs alphaTab cannot read, like MIDI) and for the writers
 * (GP7, alphaTex, MIDI). Instrument tracks become notation, their notes snapped to sixteenths or triplets (`beatsOfBar`); tab
 * tracks keep their bars, strings, frets and techniques.
 *
 * `hands`: a part for two hands on two staves where it `played` so, or every piano `always`; else all on one.
 */
export function projectToScore(alphaTab: AlphaTab, project: Project, hands?: 'played' | 'always'): model.Score {
  const { model: m } = alphaTab;
  const tracks = project.tracks.filter((t): t is InstrumentTrack | TabTrack => t.kind === 'instrument' || t.kind === 'tab');
  /** Where the notes of a track are written, by when they are played. */
  const writtenAt = new Map<InstrumentTrack, Map<number, number>>();
  /** The notes of a track, staff by staff. */
  const stavesOf = (t: InstrumentTrack): TimedNote[][] => {
    if (isKit(t)) {
      return [asHits(snap(notesOf(t), GRID), GRID)];
    }
    const two = hands && (twoHands(t) || (hands === 'always' && isPiano(t)));
    const played = two ? HANDS.map((hand) => notesOf(t, hand)) : [notesOf(t)];
    const staves = played.map((own) => snap(own, GRID));
    // the first staff last: its places count
    const places = played.flatMap((own, i) => own.map((n, at) => [n.start, staves[i]![at]!.start] as const)).reverse();
    writtenAt.set(t, new Map(places));
    return staves;
  };
  const notes = new Map(tracks.flatMap((t) => (t.kind === 'instrument' ? [[t, stavesOf(t)] as const] : [])));
  const end = Math.max(0, ...[...notes.values()].flat(2).map((n) => n.end));
  const bars = barsOf(project, end, Math.max(0, ...tracks.map((t) => (t.kind === 'tab' ? t.measures.length : 0))));

  const score = new m.Score();
  score.title = project.title;
  score.artist = project.artist ?? '';
  for (const bar of bars) {
    const master = new m.MasterBar();
    master.timeSignatureNumerator = bar.numerator;
    master.timeSignatureDenominator = bar.denominator;
    for (const tempo of project.tempoMap.filter((t) => t.tick >= bar.start && t.tick < bar.start + bar.length)) {
      master.tempoAutomations.push(m.Automation.buildTempoAutomation(false, (tempo.tick - bar.start) / bar.length, tempo.bpm, 2));
    }
    score.addMasterBar(master);
  }
  if (!score.masterBars[0]!.tempoAutomations.length) {
    score.masterBars[0]!.tempoAutomations.push(m.Automation.buildTempoAutomation(false, 0, 120, 2));
  }

  function fill(
    staff: model.Staff,
    own: TimedNote[],
    { track, drums, program, hand }: { track: InstrumentTrack | TabTrack; drums: boolean; program: number; hand?: 'right' | 'left' },
  ): void {
    staff.isPercussion = drums;
    const tab = track.kind === 'tab' ? track : undefined;
    if (tab) {
      // ours lowest first, alphaTab's highest first
      staff.stringTuning = new m.Tuning('', [...tab.tuning].reverse(), false);
      staff.capo = tab.capo;
    }
    staff.showTablature = !!tab;
    staff.showStandardNotation = true;
    const average = own.reduce((sum, n) => sum + n.pitch, 0) / Math.max(1, own.length);
    // Guitars are written an octave above their sound, in the treble clef with an 8 below.
    const guitar = gmFamily(program) === 'guitar' || tab?.instrument === 'guitar';
    const bass = tab ? tab.instrument === 'bass' : !drums && gmFamily(program) === 'bass';
    const clef = hand
      ? hand === 'left'
        ? m.Clef.F4
        : m.Clef.G2
      : drums
        ? m.Clef.Neutral
        : bass
          ? m.Clef.F4
          : guitar || !own.length || average >= BASS_BELOW
            ? m.Clef.G2
            : m.Clef.F4;

    const beats = tab ? [] : bars.map((bar) => beatsOfBar(own, bar.start, bar.start + bar.length, GRID));
    const levels = levelsOf(
      beats.map((bar) =>
        bar.map(({ notes: all }) => {
          const fresh = all.filter((n) => !n.tied).map((n) => n.velocity!);
          return fresh.length ? Math.max(...fresh) : undefined;
        }),
      ),
    );
    let level: number | undefined;
    let plucked = false;
    /** alphaTab wants the second voice in every bar once there is one. */
    const two = tab?.measures.some((measure) => measure.second?.length);
    const addTabBeats = (voice: model.Voice, all: readonly TabBeat[]) => {
      for (const written of all) {
        const beat = new m.Beat();
        beat.duration = written.duration as model.Duration;
        beat.dots = written.dots;
        if (written.tuplet) {
          [beat.tupletNumerator, beat.tupletDenominator] = written.tuplet;
        }
        if (written.chord) {
          if (!staff.chords?.has(written.chord)) {
            const chord = new m.Chord();
            chord.name = written.chord;
            staff.addChord(written.chord, chord);
          }
          beat.chordId = written.chord;
        }
        for (const tabNote of written.rest ? [] : written.notes) {
          const note = new m.Note();
          note.string = tabNote.string + 1;
          note.fret = tabNote.fret;
          techniques(m, note, tabNote);
          beat.addNote(note);
        }
        voice.addBeat(beat);
      }
    };
    bars.forEach((bar, at) => {
      const b = new m.Bar();
      b.clef = clef;
      if (guitar || bass) {
        b.clefOttava = m.Ottavia._8vb;
      }
      const key = [...project.keyMap].reverse().find((k) => k.tick <= bar.start);
      if (key && !drums) {
        const { sharps, minor } = keyOf(key.tonic, key.mode);
        b.keySignature = sharps;
        b.keySignatureType = minor ? m.KeySignatureType.Minor : m.KeySignatureType.Major;
      }
      staff.addBar(b);
      const voice = new m.Voice();
      b.addVoice(voice);
      if (tab) {
        const measure = tab.measures[at];
        addTabBeats(voice, wholeBar(measure?.beats ?? [], bar.length));
        if (two) {
          const second = new m.Voice();
          b.addVoice(second);
          if (measure?.second?.length) {
            addTabBeats(second, wholeBar(measure.second, bar.length));
          } else {
            const nothing = new m.Beat();
            nothing.isEmpty = true;
            second.addBeat(nothing);
          }
        }
        return;
      }
      beats[at]!.forEach((written, i) => {
        const beat = new m.Beat();
        beat.duration = written.duration;
        beat.dots = written.dots;
        if (written.tuplet) {
          [beat.tupletNumerator, beat.tupletDenominator] = written.tuplet;
        }
        // alphaTab counts the levels as we do
        const loud = levels[at]![i];
        beat.showDynamics = written.notes.length > 0 && loud !== level;
        level = written.notes.length ? loud : level;
        beat.dynamics = (level ?? beat.dynamics) as model.DynamicValue;
        const plucks = written.notes.some((n) => n.articulation === 'pizzicato');
        if (written.notes.length && plucks !== plucked) {
          beat.text = plucks ? 'pizz.' : 'arco';
          plucked = plucks;
        }
        beat.isLegatoOrigin = written.notes.some((n) => n.articulation === 'legato');
        for (const { pitch, tied, articulation } of written.notes) {
          const note = new m.Note();
          if (drums) {
            note.percussionArticulation = pitch;
          } else {
            note.octave = Math.floor(pitch / 12);
            note.tone = pitch % 12;
          }
          note.dynamics = beat.dynamics;
          note.isTieDestination = tied;
          note.isStaccato = articulation === 'staccato';
          beat.addNote(note);
        }
        voice.addBeat(beat);
      });
    });
  }

  tracks.forEach((track, index) => {
    const drums = track.kind === 'instrument' && isKit(track);
    const ref = track.kind === 'tab' ? track.sound : track.instrument;
    const program =
      'gmProgram' in ref ? ref.gmProgram : track.kind === 'tab' && track.instrument === 'bass' ? 33 : track.kind === 'tab' ? 25 : 0;
    const t = new m.Track();
    t.name = track.name;
    const parts = notes.get(track as InstrumentTrack) ?? [[]];
    t.ensureStaveCount(parts.length);
    // Two MIDI channels per track, never the drum channel for anything else.
    const channel = drums ? DRUM_CHANNEL : index * 2 >= DRUM_CHANNEL ? index * 2 + 1 : index * 2;
    t.playbackInfo.primaryChannel = channel;
    t.playbackInfo.secondaryChannel = drums ? channel : channel + 1;
    t.playbackInfo.program = program;
    t.playbackInfo.isMute = track.mute;
    t.playbackInfo.isSolo = track.solo;
    score.addTrack(t);
    parts.forEach((own, i) => fill(t.staves[i]!, own, { track, drums, program, hand: parts.length > 1 ? HANDS[i] : undefined }));
  });
  score.finish(new alphaTab.Settings());

  // Words and the song's chords go on the beat that sounds at their time, on the upper staff if there is one.
  const beatAt = (track: model.Track, tick: number) =>
    track.staves
      .flatMap((staff) => staff.bars.flatMap((bar) => bar.voices[0]?.beats ?? []))
      .find((b) => b.absolutePlaybackStart <= tick && tick < b.absolutePlaybackStart + b.playbackDuration && b.notes.length);
  tracks.forEach((track, index) => {
    if (track.kind !== 'instrument') {
      return;
    }
    for (const { tick, text, verse = 1 } of syllablesOf(track.lyrics ?? [])) {
      const beat = beatAt(score.tracks[index]!, writtenAt.get(track)?.get(tick) ?? tick);
      if (beat) {
        // a line a verse, also those above it that have nothing here
        beat.lyrics = Array.from({ length: Math.max(verse, beat.lyrics?.length ?? 0) }, (_, v) => beat.lyrics?.[v] ?? '');
        beat.lyrics[verse - 1] += text;
      }
    }
  });
  const first = score.tracks.find((t) => !t.staves[0]!.isPercussion);
  for (const { tick, chord: name } of first ? (project.chords ?? []) : []) {
    const beat = name && beatAt(first!, tick);
    if (beat && !beat.chordId) {
      const { staff } = beat.voice.bar;
      if (!staff.chords?.has(name)) {
        const chord = new m.Chord();
        chord.name = name;
        staff.addChord(name, chord);
      }
      beat.chordId = name;
    }
  }
  return score;
}

/** Words as alphaTab shows and saves them: a hyphen behind a syllable whose word goes on. */
export function withHyphens(score: model.Score): model.Score {
  for (const track of score.tracks) {
    for (const beat of track.staves.flatMap((s) => s.bars.flatMap((b) => b.voices.flatMap((v) => v.beats)))) {
      beat.lyrics = beat.lyrics?.map((words) => (/\S$/.test(words) ? `${words}-` : words.trim())) ?? null;
    }
  }
  return score;
}

/**
 * Several verses in straight rows, for the sheet only: alphaTab makes a row as high as the letters in it, so "un" would
 * move up and an empty one vanish. It takes a character it does not know, as this space without width, for its tallest.
 */
export function inRows(score: model.Score): model.Score {
  for (const track of score.tracks) {
    const sung = track.staves.flatMap((s) => s.bars.flatMap((b) => b.voices.flatMap((v) => v.beats))).filter((beat) => beat.lyrics);
    if (sung.some((beat) => beat.lyrics!.length > 1)) {
      sung.forEach((beat) => (beat.lyrics = beat.lyrics!.map((words) => `${words}\u200b`)));
    }
  }
  return score;
}
