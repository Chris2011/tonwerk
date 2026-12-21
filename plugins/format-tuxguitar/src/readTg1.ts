import type { Technique, TuxBeat, TuxSong, TuxTrack } from './tuxSong';

/** Big-endian bytes, and TuxGuitar 1.x's texts: a length (byte, or int) and UTF-16 characters. */
class Input {
  private at = 0;
  constructor(private readonly bytes: Uint8Array) {}
  byte(): number {
    if (this.at >= this.bytes.length) {
      throw new Error('the file ends too early');
    }
    return this.bytes[this.at++]!;
  }
  short(): number {
    const v = (this.byte() << 8) | this.byte();
    return v > 0x7fff ? v - 0x10000 : v;
  }
  int(): number {
    return (this.byte() << 24) | (this.byte() << 16) | (this.byte() << 8) | this.byte() | 0;
  }
  chars(length: number): string {
    let s = '';
    for (let i = 0; i < length; i++) {
      s += String.fromCharCode((this.byte() << 8) | this.byte());
    }
    return s;
  }
  text(): string {
    return this.chars(this.byte());
  }
  longText(): string {
    return this.chars(this.int());
  }
}

/** What TuxGuitar 1.x cannot be read for yet: features no test file of ours holds – too risky to guess their bytes. */
const notYet = (what: string) =>
  new Error(`this TuxGuitar 1.x file uses ${what}, which Tonwerk does not read yet – open it in TuxGuitar 2 and save it again`);

/** A note value with its dots and tuplet: flags (1 dotted, 2 double dotted, 4 tuplet), the value, the tuplet. */
function duration(input: Input): Pick<TuxBeat, 'value' | 'dots' | 'enters' | 'times'> {
  const flags = input.byte();
  const value = input.byte();
  const tuplet = flags & 0x04 ? { enters: input.byte(), times: input.byte() } : { enters: 1, times: 1 };
  return { value, dots: flags & 0x02 ? 2 : flags & 0x01 ? 1 : 0, ...tuplet };
}

/** A note's effects: 24 flags, some with data. */
function effects(input: Input): Technique[] {
  const flags = (input.byte() << 16) | (input.byte() << 8) | input.byte();
  const out: Technique[] = [];
  if (flags & 0x01) {
    // a bend: its points, a place and a height in quarter tones each
    const points = Array.from({ length: input.byte() }, () => [input.byte(), input.byte()] as const);
    const top = Math.max(0, ...points.map(([, value]) => value));
    if (top > 0) {
      out.push({ type: 'bend', semitones: top / 2 });
    }
  }
  if (flags & 0x02) {
    throw notYet('a tremolo bar');
  }
  if (flags & 0x04) {
    // natural harmonics carry only their type; the others more – not in our test files
    if (input.byte() !== 1) {
      throw notYet('artificial harmonics');
    }
    out.push({ type: 'harmonic' });
  }
  if (flags & 0x08) {
    throw notYet('grace notes');
  }
  if (flags & 0x10) {
    throw notYet('trills');
  }
  if (flags & 0x20) {
    throw notYet('tremolo picking');
  }
  const flag: [number, Technique][] = [
    [0x40, { type: 'vibrato' }],
    [0x80, { type: 'dead' }],
    [0x100, { type: 'slide' }],
    [0x200, { type: 'hammer' }],
    [0x2000, { type: 'palmMute' }],
    [0x80000, { type: 'letRing' }],
  ];
  return [...out, ...flag.filter(([bit]) => flags & bit).map(([, technique]) => technique)];
}

function notes(input: Input, velocity: { now: number }): TuxBeat['notes'] {
  const out: TuxBeat['notes'] = [];
  let header: number;
  do {
    header = input.byte();
    const fret = input.byte();
    const string = input.byte();
    if (header & 0x08) {
      velocity.now = input.byte();
    }
    out.push({ string, fret, velocity: velocity.now, tied: !!(header & 0x02), techniques: header & 0x04 ? effects(input) : [] });
  } while (header & 0x01);
  return out;
}

/**
 * The binary `.tg` of TuxGuitar 1.0 to 1.5 as a song – own reader, worked out from files TuxGuitar 2.0 exported for us
 * in each of these versions (TuxGuitar is LGPL: no code taken). 1.0 keeps a beat's flags in one byte; 1.1 adds a
 * byte for the voice; 1.2 more texts about the song; 1.3 and 1.5 a table of channels the tracks point to.
 * shortcut: chords, beat texts, strokes, a second voice, markers and repeats, lyrics and the effects with data other
 * than bends and natural harmonics are not read – such a file says so (TuxGuitar 2 saves it anew).
 */
export function readTg1(data: ArrayBuffer): TuxSong {
  const input = new Input(new Uint8Array(data));
  const version = /^TuxGuitar File Format - 1\.(\d)/.exec(input.text())?.[1];
  if (version === undefined) {
    throw new Error('not a TuxGuitar file');
  }
  const v = Number(version);
  const name = input.text();
  const artist = input.text();
  input.text(); // album
  input.text(); // author
  if (v >= 2) {
    for (let i = 0; i < 4; i++) {
      input.text(); // date, copyright, writer, transcriber
    }
    input.longText(); // comments
  }
  const channels = new Map<number, { program: number; drums: boolean }>();
  if (v >= 3) {
    const count = input.byte();
    for (let i = 0; i < count; i++) {
      const id = input.short();
      const bank = input.byte();
      const program = input.byte();
      for (let j = 0; j < 6; j++) {
        input.byte(); // volume, balance, chorus, reverb, phaser, tremolo
      }
      input.text(); // name
      let drums = bank === 128;
      const parameters = input.short();
      for (let j = 0; j < parameters; j++) {
        const key = input.text();
        const value = input.longText();
        drums ||= key.startsWith('gm-channel') && value === '9';
      }
      channels.set(id, { program, drums });
    }
  }

  const headers: TuxSong['headers'] = [];
  const count = input.short();
  let meter = { numerator: 4, denominator: 4 };
  let tempo = 120;
  for (let i = 0; i < count; i++) {
    const flags = input.byte();
    if (flags & 0x01) {
      const numerator = input.byte();
      meter = { numerator, denominator: duration(input).value };
    }
    if (flags & 0x02) {
      tempo = input.short();
    }
    if (flags & 0x78) {
      throw notYet('repeats or markers');
    }
    headers.push({ ...meter, tempo });
  }

  const tracks: TuxTrack[] = [];
  const trackCount = input.byte();
  for (let t = 0; t < trackCount; t++) {
    const flags = input.byte();
    const trackName = input.text();
    let channel = { program: 0, drums: false };
    if (v >= 3) {
      channel = channels.get(input.short()) ?? channel;
    } else {
      if (v === 0) {
        input.byte(); // 1.0 only: a byte before the channel, 0 in every file of ours
      }
      const midi = input.byte();
      input.byte(); // effect channel
      channel = { program: input.byte(), drums: midi === 9 };
      for (let j = 0; j < 6; j++) {
        input.byte();
      }
    }
    let fifths = 0;
    const velocity = { now: 95 };
    let value: Pick<TuxBeat, 'value' | 'dots' | 'enters' | 'times'> = { value: 4, dots: 0, enters: 1, times: 1 };
    let voiceFlags = 0;
    const measures: TuxTrack['measures'] = [];
    for (let m = 0; m < count; m++) {
      const header = input.byte();
      const beats: TuxBeat[] = [];
      let beat: number;
      do {
        beat = input.byte();
        if (v === 0) {
          if (beat & 0xf8) {
            throw notYet('chords, texts or strokes');
          }
          if (beat & 0x02) {
            value = duration(input);
          }
          beats.push({ ...value, notes: beat & 0x04 ? notes(input, velocity) : [] });
          continue;
        }
        if (beat & 0xce) {
          throw notYet('chords, texts, strokes or a second voice');
        }
        if (!(beat & 0x10)) {
          continue; // no first voice in this beat
        }
        if (beat & 0x20) {
          voiceFlags = input.byte();
        }
        if (voiceFlags & 0x02) {
          value = duration(input);
        }
        beats.push({ ...value, notes: voiceFlags & 0x01 ? notes(input, velocity) : [] });
      } while (beat & 0x01);
      if (header & 0x01) {
        input.byte(); // clef
      }
      if (header & 0x02) {
        const key = input.byte();
        if (m === 0) {
          // sharps 1–7, flats 8–14
          fifths = key > 7 ? -(key - 7) : key;
        }
      }
      measures.push({ beats });
    }
    const strings = Array.from({ length: input.byte() }, () => input.byte());
    const capo = input.byte() - 24;
    input.byte();
    input.byte();
    input.byte(); // colour
    if (flags & 0x04) {
      throw notYet('lyrics');
    }
    tracks.push({ name: trackName, ...channel, strings, capo, fifths, measures });
  }
  return { name, artist, headers, tracks };
}
