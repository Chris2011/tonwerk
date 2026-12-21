import { PPQ, type Project, type ServiceMap } from '@/plugin-api';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type TabTrack = Extract<Project['tracks'][number], { kind: 'tab' }>;
type TabBeat = TabTrack['measures'][number]['beats'][number];
type Technique = NonNullable<TabBeat['notes'][number]['techniques']>[number];

/** Little-endian bytes and MFC's texts (a length byte, 0xFF for a longer length). */
class Input {
  private at = 0;
  constructor(private readonly bytes: Uint8Array) {}
  u8(): number {
    if (this.at >= this.bytes.length) {
      throw new Error('the file ends too early');
    }
    return this.bytes[this.at++]!;
  }
  u16(): number {
    return this.u8() | (this.u8() << 8);
  }
  u32(): number {
    return (this.u16() | (this.u16() << 16)) >>> 0;
  }
  text(): string {
    let length = this.u8();
    if (length === 0xff) {
      length = this.u16();
      if (length === 0xffff) {
        length = this.u32();
      }
    }
    let s = '';
    for (let i = 0; i < length; i++) {
      s += String.fromCharCode(this.u8()); // ISO-8859-1
    }
    return s;
  }
  skip(n: number): void {
    for (let i = 0; i < n; i++) {
      this.u8();
    }
  }
  /** A count byte, then that many values of `size` bytes. */
  small(size: 1 | 2 | 4): number[] {
    return Array.from({ length: this.u8() }, () => (size === 1 ? this.u8() : size === 2 ? this.u16() : this.u32()));
  }
}

/** MFC's lists of objects: a count, then each object with a class tag – its name the first time, a number after. */
class Objects {
  private counter = 1;
  private readonly classes = new Map<number, string>();
  constructor(private readonly input: Input) {}
  list<T>(body: (className: string) => T): T[] {
    let count = this.input.u16();
    if (count === 0xffff) {
      count = this.input.u32();
    }
    return Array.from({ length: count }, () => body(this.tag()));
  }
  private tag(): string {
    const short = this.input.u16();
    const tag = short === 0x7fff ? this.input.u32() : short;
    if (tag === 0xffff) {
      this.input.u16(); // schema
      const length = this.input.u16();
      const name = String.fromCharCode(...Array.from({ length }, () => this.input.u8()));
      this.classes.set(this.counter++, name);
      this.counter++;
      return name;
    }
    // a class seen before: its number with the top bit set (of 16 bits, or of 32 for big files)
    const big = short === 0x7fff;
    const known = (big ? tag & 0x80000000 : tag & 0x8000) ? this.classes.get(big ? tag & 0x7fffffff : tag & 0x7fff) : undefined;
    if (known === undefined) {
      throw new Error('an object Power Tab files do not hold');
    }
    this.counter++;
    return known;
  }
}

interface Barline {
  position: number;
  key: number;
  meter: [number, number];
}
interface Position {
  position: number;
  value: number;
  dots: number;
  rest: boolean;
  flags: number;
  notes: { string: number; fret: number; flags: number; complex: number[] }[];
}

const TONICS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const FORMULAS = ['', 'm', '+', '°', '5', '6', 'm6', '7', 'maj7', 'm7', '+7', '°7', 'm(maj7)', 'm7b5'];

/** A chord name: its root, its formula, a bass of its own. */
function chordName(input: Input): string {
  const key = input.u16();
  const formula = input.u8();
  input.u16(); // added and altered notes
  input.u8(); // type and fret of a diagram
  if (formula & 0x10) {
    return 'N.C.';
  }
  const tonic = (key >> 8) & 0xf;
  const bass = key & 0xf;
  return (TONICS[tonic] ?? 'C') + (FORMULAS[formula & 0xf] ?? '') + (bass !== tonic ? `/${TONICS[bass]}` : '');
}

function barline(input: Input): Barline {
  const position = input.u8();
  input.u8(); // type and repeats
  const key = input.u8() & 0xf;
  const time = input.u32();
  input.u8(); // pulses
  input.u8(); // rehearsal sign letter
  input.text(); // and its text
  const meter: [number, number] = time & 0x400000 ? [4, 4] : time & 0x800000 ? [2, 2] : [(time >>> 27) + 1, 1 << ((time >>> 24) & 0x7)];
  return { position, key, meter };
}

const font = (input: Input) => {
  input.text();
  input.skip(4 + 4 + 3 + 4);
};

/** The techniques of a note: its own flags, the symbols with data, and its position's flags. */
function techniquesOf(note: Position['notes'][number], position: Position): Technique[] {
  const out: Technique[] = [];
  if (note.flags & 0x02) {
    out.push({ type: 'dead' });
  }
  if (note.flags & 0x08) {
    out.push({ type: 'hammer' });
  }
  if (note.flags & 0x10) {
    out.push({ type: 'pull' });
  }
  for (const symbol of note.complex) {
    const kind = String.fromCharCode(symbol >>> 24);
    if (kind === 'd') {
      out.push({ type: 'slide' });
    }
    // bent pitch in quarter steps
    if (kind === 'e' && (symbol >> 4) & 0xf) {
      out.push({ type: 'bend', semitones: ((symbol >> 4) & 0xf) / 2 });
    }
    if (kind === 'f' || kind === 'h') {
      out.push({ type: 'harmonic' });
    }
  }
  if (position.flags & 0x18) {
    out.push({ type: 'vibrato' });
  }
  if (position.flags & 0x2000) {
    out.push({ type: 'palmMute' });
  }
  if (position.flags & 0x80000) {
    out.push({ type: 'letRing' });
  }
  if (note.flags & 0x40) {
    out.push({ type: 'harmonic' });
  }
  return out;
}

/**
 * A Power Tab 1.7 file (`.ptb`) → a Tonwerk `Project`, with a reader of our own, after the format as written up from
 * Power Tab Editor 2.0's reader (facts, no code – it is GPL). Its guitar and bass scores: every staff a tab track
 * with its guitar's tuning, capo and sound; systems cut into bars by their barlines, with meter and key; notes with
 * ties, dead notes, hammer-ons and pull-offs, slides, bends, vibrato, palm mute, let ring and harmonics; tempo and
 * chord names.
 * shortcut: the first voice of each staff and the guitar a staff starts with; rhythm slashes, repeats, dynamics and
 * tuplets (tabs here keep note values only) are not read; versions before 1.7 are not.
 */
export function readPowerTab(data: ArrayBuffer, build: Build, source: { importer: string; fileName?: string }): Project {
  const input = new Input(new Uint8Array(data));
  if (input.u32() !== 0x62617470) {
    throw new Error('not a Power Tab file');
  }
  if (input.u16() !== 4) {
    throw new Error('a Power Tab file older than 1.7 – open it in Power Tab Editor 1.7 and save it again');
  }
  let title = '';
  let artist = '';
  if (input.u8() === 0) {
    input.u8(); // what it holds
    title = input.text();
    artist = input.text();
    const release = input.u8();
    if (release === 0) {
      input.u8();
      input.text();
      input.u16();
      input.u8();
    } else if (release === 1) {
      input.text();
      input.u8();
    } else if (release === 2) {
      input.text();
      input.skip(6);
    }
    if (input.u8() === 0) {
      input.text(); // composer
      input.text(); // lyricist
    }
    for (let i = 0; i < 7; i++) {
      input.text();
    }
  } else {
    title = input.text();
    input.text();
    input.u16();
    input.u8();
    artist = input.text();
    input.text();
    input.text();
  }

  const objects = new Objects(input);
  const scores = [0, 1].map(() => {
    const guitars = objects.list(() => {
      input.u8(); // number
      const name = input.text();
      const program = input.u8();
      input.skip(6); // volume, pan, reverb, chorus, tremolo, phaser
      const capo = input.u8();
      input.text(); // tuning name
      input.u8(); // sharps, notation offset
      return { name, program: program > 127 ? 0 : program, capo, tuning: input.small(1) };
    });
    objects.list(() => {
      chordName(input);
      input.u8();
      input.small(1);
    });
    objects.list(() => {
      input.text();
      input.skip(16 + 1);
      font(input);
    });
    const guitarIns = objects.list(() => ({ system: input.u16(), staff: input.u8(), position: input.u8(), data: input.u16() }));
    const tempos = objects.list(() => {
      const t = { system: input.u16(), position: input.u8(), data: input.u32() };
      input.text();
      return t;
    });
    objects.list(() => input.skip(6)); // dynamics
    objects.list(() => input.skip(7)); // alternate endings
    const systems = objects.list(() => {
      input.skip(16 + 1 + 4); // rect, end bar, spacing
      const start = barline(input);
      objects.list(() => {
        input.u8();
        input.small(2);
      });
      const chords = objects.list(() => ({ position: input.u8(), name: chordName(input) }));
      objects.list(() => {
        input.u8();
        input.u8();
        input.u32();
      });
      const staves = objects.list(() => {
        input.skip(5);
        const voice = () =>
          objects.list((): Position => {
            const position = input.u8();
            input.u16(); // beaming, tuplet
            const flags = input.u32();
            input.small(4);
            const notes = objects.list(() => {
              // the string (0 the highest) in the top three bits, the fret below
              const place = input.u8();
              return { string: place >> 5, fret: place & 0x1f, flags: input.u16(), complex: input.small(4) };
            });
            return { position, value: flags >>> 24, dots: flags & 0x2 ? 2 : flags & 0x1 ? 1 : 0, rest: !!(flags & 0x4), flags, notes };
          });
        const first = voice();
        voice(); // the second voice
        return first;
      });
      const barlines = objects.list(() => barline(input));
      return { bars: [start, ...barlines].sort((a, b) => a.position - b.position), chords, staves };
    });
    return { guitars, guitarIns, tempos, systems };
  });
  font(input);
  font(input);
  font(input);

  const project = build.newProject(title || source.fileName?.replace(/\.[^.]+$/, '') || 'Song');
  project.artist = artist || undefined;
  project.meta.source = { importer: source.importer, fileName: source.fileName };
  project.tempoMap = [];
  project.meterMap = [];
  project.keyMap = [];
  const tracks: TabTrack[] = [];

  scores.forEach((score, part) => {
    // where every bar of the score starts: system, barline, tick
    const bars: { system: number; line: Barline; next?: number; tick: number }[] = [];
    let tick = 0;
    score.systems.forEach((system, s) =>
      system.bars.forEach((line, b) => {
        bars.push({ system: s, line, next: system.bars[b + 1]?.position, tick });
        tick += (line.meter[0] * PPQ * 4) / line.meter[1];
      }),
    );
    if (part === 0 || !project.meterMap.length) {
      bars.forEach(({ line, tick: at }, i) => {
        const before = bars[i - 1]?.line;
        if (!before || before.meter.join() !== line.meter.join()) {
          project.meterMap.push({ bar: i, numerator: line.meter[0], denominator: line.meter[1] });
        }
        if (!before || before.key !== line.key) {
          const fifths = line.key > 7 ? -(line.key - 7) : line.key;
          project.keyMap.push({ tick: at, tonic: (((fifths * 7) % 12) + 12) % 12, mode: 'major' });
        }
      });
      for (const t of score.tempos) {
        const bar = bars.find(
          (b) => b.system === t.system && b.line.position <= t.position && (b.next === undefined || t.position < b.next),
        );
        const at = bar?.tick ?? 0;
        project.tempoMap = [...project.tempoMap.filter((e) => e.tick !== at), { tick: at, bpm: t.data & 0xffff }];
      }
    }
    const staffCount = Math.max(0, ...score.systems.map((s) => s.staves.length));
    for (let staff = 0; staff < staffCount; staff++) {
      // the guitar the staff starts with: its first guitar-in, else the guitar of its number
      const into = score.guitarIns.filter((g) => g.staff === staff).sort((a, b) => a.system - b.system || a.position - b.position)[0];
      const mask = into ? into.data >> 8 : 1 << staff;
      const guitar = score.guitars.find((_, i) => mask & (1 << i)) ?? score.guitars[staff] ?? score.guitars[0];
      if (!guitar) {
        continue;
      }
      const strings = guitar.tuning.length;
      const measures = bars.map((bar) => {
        const system = score.systems[bar.system]!;
        const positions = (system.staves[staff] ?? []).filter(
          (p) => p.position >= bar.line.position && (bar.next === undefined || p.position < bar.next),
        );
        const chordOf = (p: Position) => system.chords.find((c) => c.position === p.position)?.name;
        return {
          beats: positions
            .sort((a, b) => a.position - b.position)
            .map((p): TabBeat => {
              const chord =
                chordOf(p) ?? (p === positions[0] ? system.chords.find((c) => c.position === bar.line.position)?.name : undefined);
              return {
                duration: Math.min(64, Math.max(1, p.value || 8)),
                dots: p.dots,
                rest: p.rest || !p.notes.length,
                notes: (p.rest ? [] : p.notes)
                  .map((n) => {
                    const techniques = [...(n.flags & 0x01 ? [{ type: 'tie' as const }] : []), ...techniquesOf(n, p)];
                    return { string: strings - 1 - n.string, fret: n.fret, ...(techniques.length ? { techniques } : {}) };
                  })
                  .sort((a, b) => a.string - b.string),
                ...(chord ? { chord } : {}),
              };
            }),
        };
      });
      const tab = build.newTrack('tab', guitar.name, tracks.length) as TabTrack;
      tracks.push({
        ...tab,
        name: guitar.name || tab.name,
        instrument: part === 1 ? 'bass' : 'guitar',
        tuning: [...guitar.tuning].reverse(),
        capo: guitar.capo,
        sound: { gmProgram: guitar.program },
        measures,
      });
    }
  });
  if (!project.tempoMap.length || project.tempoMap[0]!.tick !== 0) {
    project.tempoMap.unshift({ tick: 0, bpm: 120 });
  }
  if (!project.meterMap.length) {
    project.meterMap = [{ bar: 0, numerator: 4, denominator: 4 }];
  }
  if (!project.keyMap.length) {
    project.keyMap = [{ tick: 0, tonic: 0, mode: 'major' }];
  }
  project.tracks = tracks;
  return project;
}
