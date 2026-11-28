import type * as AlphaTabModule from '@coderline/alphatab';
import type { model } from '@coderline/alphatab';
import { GM_DRUMS, gmFamily, PPQ, type Project } from '@/plugin-api';
import { beatsOfBar, snap, type TimedNote } from './quantize';

type AlphaTab = typeof AlphaTabModule;
type InstrumentTrack = Extract<Project['tracks'][number], { kind: 'instrument' }>;

/** Sixteenth notes: the grid MIDI notes snap to. */
const GRID = PPQ / 4;
/** Below this average pitch a part is written in the bass clef. */
const BASS_BELOW = 57;
const DRUM_CHANNEL = 9;

/** A key as alphaTab writes it: sharps (positive) or flats (negative) of the major key, and major or minor. */
function keyOf(tonic: number, mode: 'major' | 'minor'): { sharps: number; minor: boolean } {
  const major = mode === 'minor' ? (tonic + 3) % 12 : tonic;
  const fifths = (major * 7) % 12;
  return { sharps: fifths > 6 ? fifths - 12 : fifths, minor: mode === 'minor' };
}

/** The bars of the song (start tick, length, meter) until every note has ended – at least one. */
function barsOf(project: Project, end: number) {
  const bars: { start: number; length: number; numerator: number; denominator: number }[] = [];
  for (let start = 0; start < end || bars.length === 0;) {
    const meter = [...project.meterMap].reverse().find((m) => m.bar <= bars.length) ?? { numerator: 4, denominator: 4 };
    const length = (meter.numerator * PPQ * 4) / meter.denominator;
    bars.push({ start, length, numerator: meter.numerator, denominator: meter.denominator });
    start += length;
  }
  return bars;
}

const notesOf = (track: InstrumentTrack): TimedNote[] =>
  track.clips.flatMap((clip) =>
    clip.notes.map((n) => ({ start: clip.startTick + n.tick, end: clip.startTick + n.tick + n.durationTicks, pitch: n.pitch })),
  );

/**
 * A Tonwerk project (its instrument tracks) as an alphaTab score, so the player can show and play songs that came
 * from MIDI – alphaTab reads no MIDI. Notes snap to sixteenths (`quantize.ts`); notation only, no tab.
 */
export function projectToScore(alphaTab: AlphaTab, project: Project): model.Score {
  const { model: m } = alphaTab;
  const parts = project.tracks
    .filter((t): t is InstrumentTrack => t.kind === 'instrument')
    .map((track) => ({ track, notes: snap(notesOf(track), GRID) }));
  const bars = barsOf(project, Math.max(0, ...parts.flatMap((p) => p.notes.map((n) => n.end))));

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
  if (!bars.length || !score.masterBars[0]!.tempoAutomations.length) {
    score.masterBars[0]!.tempoAutomations.push(m.Automation.buildTempoAutomation(false, 0, 120, 2));
  }

  parts.forEach(({ track, notes }, index) => {
    const drums = 'instrumentId' in track.instrument && track.instrument.instrumentId === GM_DRUMS;
    const t = new m.Track();
    t.name = track.name;
    t.ensureStaveCount(1);
    // Two MIDI channels per track, never the drum channel for anything else.
    const channel = drums ? DRUM_CHANNEL : index * 2 >= DRUM_CHANNEL ? index * 2 + 1 : index * 2;
    t.playbackInfo.primaryChannel = channel;
    t.playbackInfo.secondaryChannel = drums ? channel : channel + 1;
    t.playbackInfo.program = 'gmProgram' in track.instrument ? track.instrument.gmProgram : 0;
    score.addTrack(t);
    const staff = t.staves[0]!;
    staff.isPercussion = drums;
    staff.showTablature = false;
    staff.showStandardNotation = true;
    const average = notes.reduce((sum, n) => sum + n.pitch, 0) / Math.max(1, notes.length);
    // Guitars are written an octave above their sound, in the treble clef with an 8 below.
    const guitar = 'gmProgram' in track.instrument && gmFamily(track.instrument.gmProgram) === 'guitar';
    const clef = drums ? m.Clef.Neutral : guitar || average >= BASS_BELOW ? m.Clef.G2 : m.Clef.F4;

    for (const bar of bars) {
      const b = new m.Bar();
      b.clef = clef;
      if (guitar) {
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
      for (const written of beatsOfBar(notes, bar.start, bar.start + bar.length, GRID)) {
        const beat = new m.Beat();
        beat.duration = written.duration;
        beat.dots = written.dots;
        for (const { pitch, tied } of written.notes) {
          const note = new m.Note();
          if (drums) {
            note.percussionArticulation = pitch;
          } else {
            note.octave = Math.floor(pitch / 12);
            note.tone = pitch % 12;
          }
          note.isTieDestination = tied;
          beat.addNote(note);
        }
        voice.addBeat(beat);
      }
    }
  });
  score.finish(new alphaTab.Settings());
  return score;
}
