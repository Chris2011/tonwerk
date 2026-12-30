import type * as AlphaTabModule from '@coderline/alphatab';
import type { model } from '@coderline/alphatab';

type AlphaTab = typeof AlphaTabModule;

/** Note values as Guitar Pro 5 keeps them: −2 whole … 4 sixty-fourth. */
const DURATIONS: Record<number, number> = { 1: -2, 2: -1, 4: 0, 8: 1, 16: 2, 32: 3, 64: 4 };
/** Strings for a track of notes without tab (piano, from MIDI): seven, an octave apart, highest first – any note fits. */
const NOTATION = [84, 72, 60, 48, 36, 24, 12];
const DRUM_STRINGS = [0, 0, 0, 0, 0, 0, 0];

/** Little-endian bytes, and the string kinds of Guitar Pro. */
class Bytes {
  private readonly parts: number[] = [];
  byte(v: number) {
    this.parts.push(v & 0xff);
  }
  bytes(n: number, v = 0) {
    for (let i = 0; i < n; i++) {
      this.byte(v);
    }
  }
  short(v: number) {
    this.byte(v);
    this.byte(v >> 8);
  }
  int(v: number) {
    for (let i = 0; i < 4; i++) {
      this.byte(v >> (8 * i));
    }
  }
  raw(data: Uint8Array) {
    data.forEach((b) => this.byte(b));
  }
  /** A length byte, then always `size` bytes. */
  fixed(text: string, size: number) {
    const data = new TextEncoder().encode(text).slice(0, size);
    this.byte(data.length);
    this.raw(data);
    this.bytes(size - data.length);
  }
  /** An int one more than the length, the length as a byte, the text. */
  intByte(text: string) {
    const data = new TextEncoder().encode(text).slice(0, 255);
    this.int(data.length + 1);
    this.byte(data.length);
    this.raw(data);
  }
  /** An int (the length), the text. */
  intString(text: string) {
    const data = new TextEncoder().encode(text);
    this.int(data.length);
    this.raw(data);
  }
  done() {
    return Uint8Array.from(this.parts);
  }
}

/** The strings a staff is written on in the file, highest first. */
function stringsOf(staff: model.Staff): number[] {
  return staff.isPercussion ? DRUM_STRINGS : staff.isStringed ? [...staff.stringTuning.tunings] : NOTATION;
}

/** The notes of a beat on strings (0 = highest), each string once: tab notes on their own, the others where they fit. */
function placed(staff: model.Staff, beat: model.Beat, strings: number[]): Map<number, model.Note> {
  const on = new Map<number, model.Note>();
  if (staff.isStringed && !staff.isPercussion) {
    beat.notes.forEach((n) => on.set(strings.length - n.string, n));
    return on;
  }
  const pitch = (n: model.Note) => (staff.isPercussion ? n.percussionArticulation : n.realValue);
  // a tied note stays on its origin's string: in Guitar Pro the tie belongs to the string
  const tied = beat.notes.filter((n) => n.isTieDestination && n.tieOrigin && stringOf.has(n.tieOrigin));
  for (const note of tied) {
    const string = stringOf.get(note.tieOrigin!)!;
    if (!on.has(string)) {
      on.set(string, note);
    }
  }
  for (const note of [...beat.notes].filter((n) => ![...on.values()].includes(n)).sort((a, b) => pitch(b) - pitch(a))) {
    const free = strings.findIndex((tuning, i) => !on.has(i) && tuning <= pitch(note));
    if (free >= 0) {
      on.set(free, note);
    }
  }
  on.forEach((note, string) => stringOf.set(note, string));
  return on;
}
/** The string each note was put on, so the note tied to it goes on the same one. */
const stringOf = new WeakMap<model.Note, number>();

function writeNote(out: Bytes, m: AlphaTab['model'], note: model.Note, fret: number): void {
  const bend = Math.max(0, ...(note.bendPoints ?? []).map((p) => p.value));
  const fx1 = (bend > 0 ? 0x01 : 0) | (note.isHammerPullOrigin ? 0x02 : 0) | (note.isLetRing ? 0x08 : 0);
  const slide = (note.slideOutType as number) !== 0;
  const harmonic = (note.harmonicType as number) !== 0;
  const fx2 = (note.isPalmMute ? 0x02 : 0) | (slide ? 0x08 : 0) | (harmonic ? 0x10 : 0) | ((note.vibrato as number) !== 0 ? 0x40 : 0);
  out.byte(0x20 | 0x10 | (fx1 || fx2 ? 0x08 : 0));
  out.byte(note.isDead ? 3 : note.isTieDestination ? 2 : 1);
  out.byte(note.dynamics + 1); // 1 ppp … 8 fff
  out.byte(fret);
  out.byte(0);
  if (fx1 || fx2) {
    out.byte(fx1);
    out.byte(fx2);
    if (bend > 0) {
      // a bend up and held; Guitar Pro counts 25 per quarter tone
      out.byte(1);
      out.int(bend * 25);
      out.int(2);
      for (const [offset, value] of [
        [0, 0],
        [60, bend * 25],
      ]) {
        out.int(offset!);
        out.int(value!);
        out.byte(0);
      }
    }
    if (slide) {
      out.byte(note.slideOutType === m.SlideOutType.Legato ? 2 : 1);
    }
    if (harmonic) {
      out.byte(1);
    }
  }
}

function writeBeat(out: Bytes, m: AlphaTab['model'], staff: model.Staff, beat: model.Beat, tempo?: number): void {
  const strings = stringsOf(staff);
  const notes = placed(staff, beat, strings);
  const chord = beat.chordId ? (staff.chords?.get(beat.chordId)?.name ?? beat.chordId) : '';
  out.byte(
    (beat.dots ? 0x01 : 0) | (chord ? 0x02 : 0) | (tempo !== undefined ? 0x10 : 0) | (beat.hasTuplet ? 0x20 : 0) | (notes.size ? 0 : 0x40),
  );
  if (!notes.size) {
    out.byte(0x02); // a rest
  }
  out.byte(DURATIONS[beat.duration] ?? 0);
  if (beat.hasTuplet) {
    out.int(beat.tupletNumerator);
  }
  if (chord) {
    out.bytes(17);
    out.fixed(chord, 21);
    out.bytes(4);
    out.int(0);
    for (let i = 0; i < 7; i++) {
      out.int(-1);
    }
    out.bytes(6);
    out.bytes(26);
  }
  if (tempo !== undefined) {
    out.byte(-1); // instrument: unchanged
    out.bytes(16); // sound bank
    out.bytes(6, -1); // volume, balance, chorus, reverb, phaser, tremolo: unchanged
    out.intByte('');
    out.int(tempo);
    out.byte(0); // at once
    out.byte(0); // tempo shown
    out.byte(0);
    out.byte(-1); // no wah
    out.intByte('');
    out.intByte('');
  }
  let flags = 0;
  notes.forEach((_, i) => (flags |= 1 << (6 - i)));
  out.byte(flags);
  for (const i of [...notes.keys()].sort((a, b) => a - b)) {
    const note = notes.get(i)!;
    const fret = staff.isPercussion ? note.percussionArticulation : staff.isStringed ? note.fret : note.realValue - strings[i]!;
    writeNote(out, m, note, fret);
  }
  out.short(0);
}

/**
 * An alphaTab score (as `projectToScore` builds it) as Guitar Pro 5 (version 5.10), our own writer: alphaTab only
 * writes GP7. GP5 opens in Guitar Pro 5 to 8 and most tab programs. Every track keeps its notes – tabs on their
 * strings and frets, other parts on seven strings an octave apart (shown as notation), drums by their General MIDI
 * number –, its chords, ties and techniques; tempo, meter and key per bar.
 * shortcut: at most seven notes at once per track (Guitar Pro has no more strings); lyrics, repeats
 * and markers are not written.
 */
export function writeGp5(alphaTab: AlphaTab, score: model.Score): Uint8Array<ArrayBuffer> {
  const m = alphaTab.model;
  const out = new Bytes();
  out.fixed('FICHIER GUITAR PRO v5.10', 30);
  for (const text of [score.title, '', score.artist, '', '', '', '', '', '']) {
    out.intByte(text);
  }
  out.int(0); // notice lines
  out.int(0); // lyrics: none
  for (let i = 0; i < 5; i++) {
    out.int(1);
    out.intString('');
  }
  out.bytes(19); // master effect
  out.bytes(28); // page
  out.short(0);
  for (let i = 0; i < 10; i++) {
    out.intByte('');
  }
  const first = score.masterBars[0]?.tempoAutomations[0]?.value ?? score.tempo;
  out.intByte('');
  out.int(Math.round(first));
  out.byte(0);
  out.int(0); // key
  out.byte(0); // octave
  for (let port = 0; port < 4; port++) {
    for (let channel = 0; channel < 16; channel++) {
      const track =
        port === 0
          ? score.tracks.find((t) => t.playbackInfo.primaryChannel === channel || t.playbackInfo.secondaryChannel === channel)
          : undefined;
      out.int(track?.playbackInfo.program ?? 0);
      out.byte(13); // volume
      out.byte(8); // balance: middle
      out.bytes(4);
      out.bytes(2);
    }
  }
  // no directions
  for (let i = 0; i < 19; i++) {
    out.short(-1);
  }
  out.int(0); // master reverb
  out.int(score.masterBars.length);
  out.int(score.tracks.length);

  score.masterBars.forEach((bar, b) => {
    const before = score.masterBars[b - 1];
    const numerator = !before || before.timeSignatureNumerator !== bar.timeSignatureNumerator;
    const denominator = !before || before.timeSignatureDenominator !== bar.timeSignatureDenominator;
    const key = score.tracks[0]?.staves[0]?.bars[b];
    const keyBefore = b > 0 ? score.tracks[0]?.staves[0]?.bars[b - 1] : undefined;
    const keyChange =
      !!key && (!keyBefore || keyBefore.keySignature !== key.keySignature || keyBefore.keySignatureType !== key.keySignatureType);
    out.byte((numerator ? 0x01 : 0) | (denominator ? 0x02 : 0) | (keyChange ? 0x40 : 0));
    if (numerator) {
      out.byte(bar.timeSignatureNumerator);
    }
    if (denominator) {
      out.byte(bar.timeSignatureDenominator);
    }
    if (keyChange) {
      out.byte(key!.keySignature);
      out.byte((key!.keySignatureType as number) === 1 ? 1 : 0);
    }
    if (numerator || denominator) {
      out.bytes(4, 2); // beams
    }
    out.byte(0); // alternate endings
    out.byte(0); // triplet feel
    out.byte(0);
  });

  score.tracks.forEach((track) => {
    const staff = track.staves[0]!;
    const info = track.playbackInfo;
    const strings = stringsOf(staff);
    out.byte((staff.isPercussion ? 0x01 : 0) | 0x08 | (info.isSolo ? 0x10 : 0) | (info.isMute ? 0x20 : 0));
    out.fixed(track.name, 40);
    out.int(strings.length);
    for (let i = 0; i < 7; i++) {
      out.int(strings[i] ?? 0);
    }
    out.int(1); // port
    out.int(info.primaryChannel + 1);
    out.int(info.secondaryChannel + 1);
    out.int(24); // frets
    out.int(staff.capo);
    out.bytes(4); // colour
    out.byte(staff.isStringed && !staff.isPercussion ? 3 : 2); // tab and notation, or notation only
    out.bytes(4);
    out.int(staff.bars[0]?.clef === m.Clef.F4 ? 12 : 0);
    out.int(0);
    out.int(0);
    out.bytes(12);
    out.bytes(16); // sound bank
    out.bytes(4);
    out.intByte('');
    out.intByte('');
  });
  out.byte(0);

  score.masterBars.forEach((master, b) => {
    // tempo changes after the first go on the first beat of their bar, in the first track
    const changes = master.tempoAutomations.filter((_, i) => b > 0 || i > 0).map((t) => Math.round(t.value));
    score.tracks.forEach((track, t) => {
      const staff = track.staves[0]!;
      const beats = staff.bars[b]?.voices[0]?.beats ?? [];
      out.int(beats.length);
      beats.forEach((beat, i) => writeBeat(out, m, staff, beat, t === 0 && i === 0 ? changes.at(-1) : undefined));
      const second = staff.bars[b]?.voices[1];
      if (second && !second.isEmpty) {
        out.int(second.beats.length);
        second.beats.forEach((beat) => writeBeat(out, m, staff, beat));
      } else {
        // one empty beat
        out.int(1);
        out.raw(Uint8Array.of(0x40, 0x00, 0x00, 0x00, 0x00, 0x00));
      }
      out.byte(0);
    });
  });
  return out.done();
}
