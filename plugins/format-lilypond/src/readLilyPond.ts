import { GM_DRUMS, joinHands, PPQ, wholeBar, type Lyric, type Note, type Project, type ServiceMap } from '@/plugin-api';
import { CHORDS, DRUMS, INSTRUMENTS, noteName, SEMITONES, TUNINGS, type Language } from './names';
import { Source } from './source';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type InstrumentTrack = Extract<Project['tracks'][number], { kind: 'instrument' }>;
type TabTrack = Extract<Project['tracks'][number], { kind: 'tab' }>;
type TabBeat = TabTrack['measures'][number]['beats'][number];
type TabNote = TabTrack['measures'][number]['beats'][number]['notes'][number];
type Technique = NonNullable<TabNote['techniques']>[number];

const WHOLE = PPQ * 4;
/** Goes on for a name that is none. */
const NO_NAME = { step: 0, alter: 0 };
const STANDARD = TUNINGS['guitar-tuning']!;
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const VELOCITIES: Record<string, number> = { ppp: 16, pp: 33, p: 49, mp: 64, mf: 80, f: 96, ff: 112, fff: 126 };
/** Semitones from a church mode's tonic up to the major key with the same accidentals. */
const MODES: Record<string, number> = { ionian: 0, dorian: 10, phrygian: 8, lydian: 7, mixolydian: 5, locrian: 1 };
/** Commands with one argument that says nothing about what sounds. */
const ONE_ARGUMENT = new Set(
  'clef bar ottava bendAfter mark textMark sectionLabel barNumberCheck tag removeWithTag keepWithTag language version include magnifyMusic accidentalStyle'.split(
    ' ',
  ),
);

interface Sounding {
  pitch: number;
  string?: number;
  note: Note;
  techniques: Technique[];
}
interface Beat {
  tick: number;
  value: number;
  dots: number;
  /** How much shorter it is than written: 2/3 in a triplet. */
  factor: number;
  notes: Sounding[];
}
interface Voice {
  notes: Note[];
  beats: Beat[];
  /** Where a syllable can go: each new note, but not those under a slur. */
  places: { tick: number; slurred: boolean }[];
  slur: boolean;
  /** Notes tied on, by pitch. */
  tied: Map<number, Note>;
  /** Where its author ended the last bar (`|`). */
  bar?: number;
}
interface Staff {
  name: string;
  program?: number;
  drums: boolean;
  /** The strings, lowest first – a TabStaff. */
  tuning?: number[];
  /** How far from what is written it sounds, in semitones (`\transposition`). */
  sounds?: number;
  voices: Voice[];
  lyrics: Lyric[];
  /** The voice whose words these are, and how many verses it has so far. */
  singer?: Voice;
  verses?: number;
  /** The `PianoStaff` it is in. */
  brace?: object;
}
/** Where the music is read into: the place in time and what surrounds it. */
interface Context {
  at: number;
  factor: number;
  mode: 'notes' | 'drums' | 'chords';
  /** The last note's place on the staff (`\relative`). */
  relative?: number;
  transpose: number;
  velocity: number;
  staff?: Staff;
  voice?: Voice;
  /** Name of the group around it, for a staff without one. */
  group: string;
  brace?: object;
  /** Read, but not heard: grace notes, cues. */
  mute: boolean;
}
interface Score {
  staves: Staff[];
  instrument: string;
  chords: { tick: number; chord: string }[];
  meters: { tick: number; meter: [number, number] }[];
  keys: { tick: number; tonic: number; mode: 'major' | 'minor' }[];
  tempos: { tick: number; bpm: number }[];
  pickup?: number;
  /** Written to be heard: it has a `\midi` block. */
  heard: boolean;
  /** Where its author says a bar ends (`|`). */
  checks: number[];
}

/** A LilyPond file: it has music, or a version, in LilyPond's words. */
export const isLilyPond = (text: string) =>
  /\\version\s+"/.test(text) || (/\\(?:relative|score|new\s+\w*Staff)\b/.test(text) && text.includes('{'));

const newVoice = (): Voice => ({ notes: [], beats: [], places: [], slur: false, tied: new Map() });

/** The tempo of a `\midi` block: `\tempo 4 = 90`, or in older files `tempoWholesPerMinute = #(ly:make-moment 90 4)`. */
function tempoOf(midi: string): { tick: number; bpm: number }[] {
  const [, value, dots, count] = /\\tempo\s+(\d+)(\.?)\s*=\s*(\d+)/.exec(midi) ?? [];
  const [, n, d] = /tempoWholesPerMinute\s*=\s*#\s*\(ly:make-moment\s+(\d+)[\s/]+(\d+)/.exec(midi) ?? [];
  const bpm = count ? (Number(count) * 4 * (dots ? 1.5 : 1)) / Number(value) : (Number(n) * 4) / Number(d);
  return bpm > 0 ? [{ tick: 0, bpm: Math.round(bpm * 100) / 100 }] : [];
}

/** What is wrong with a text: a word for it, and the word of the text it is about. */
export type Tell = (what: string, line: number, word?: string, error?: boolean) => void;
/** Signs and settings of the page that change nothing of what sounds: no word about them. */
const SILENT =
  /^(?:voice(?:One|Two|Three|Four)|oneVoice|tabFullNotation|tabNumbersOnly|(?:stem|slur|tie|dots|tuplet|phrasingSlur|dynamic)(?:Up|Down|Neutral)|autoBeamO(?:n|ff)|(?:no|page|noPage)?[bB]reak|(?:numeric|default)TimeSignature|once|temporary|fine|shift(?:On+|Off)|noBeam|cadenzaO(?:n|ff)|mergeDifferently\w+|alternative|unfoldRepeats|(?:unH|h)ideNotes|laissezVibrer|glissando|harmonic|bar)$/;

export class Reader {
  private readonly src: Source;
  private readonly variables = new Map<string, { at: number; args: string[] }>();
  private language: Language = 'nederlands';
  private readonly old: boolean;
  private depth = 0;
  // LilyPond's reader keeps the last length and the last chord for whatever comes next
  private length = { value: 4, dots: 0, scale: 1 };
  private last: Sounding[] = [];
  private repeat: { pitch: number; string?: number }[] = [];
  private pending: Technique[] = [];
  /** Where the arguments of the music function being read start, by name: those that are music. */
  private given = new Map<string, number>();
  /** The voice of the staff before, for the words written after it. */
  private sung?: Voice;
  private score!: Score;
  private staffIds = new Map<string, Staff>();
  private voiceIds = new Map<string, Voice>();
  private songs: { staff?: Staff; voice: () => Voice | undefined; words: string[]; score: Score }[] = [];
  readonly scores: Score[] = [];
  /** Music of rests only: a text that has only been begun. */
  silent?: Score;
  readonly header: Record<string, string> = {};

  /** With `tell` it says what it cannot read, and goes on; without, it throws. */
  constructor(
    text: string,
    private readonly tell?: Tell,
  ) {
    this.src = new Source(text);
    const [, major, minor] = text.match(/\\version\s*"(\d+)\.(\d+)/) ?? [];
    this.old = Number(major) * 1000 + Number(minor) < 2018;
    this.file();
    for (const { staff, voice, words, score } of this.songs) {
      this.sing(voice(), staff, words, score);
    }
  }

  private get line(): number {
    return this.src.text.slice(0, this.src.at).split('\n').length;
  }
  private fail(what: string, word: string): never {
    throw new Error(`line ${this.line}: "${word}" is no ${what}`);
  }
  /** What cannot be read, and what to go on with instead. */
  private wrong<T>(what: string, word: string, instead: T): T {
    if (!this.tell) {
      this.fail(what, word);
    }
    this.tell(what, this.line, word, true);
    return instead;
  }

  // ——— the file ———

  private file(): void {
    const { src } = this;
    while (!src.end) {
      src.space();
      if (src.end) {
        return;
      }
      if (/[#$]/.test(src.peek())) {
        src.scheme();
        continue;
      }
      const named = src.match(/"?([A-Za-z][\w-]*)"?(?:\.[\w.-]+)?\s*=(?!=)\s*/y);
      if (named) {
        this.define(named[1]!);
        continue;
      }
      const command = src.match(/\\([A-Za-z]+)/y)?.[1];
      if (command === 'header') {
        this.readHeader(this.header);
      } else if (command === 'score') {
        this.readScore(true);
      } else if (command === 'book' || command === 'bookpart') {
        src.next(/\{/y);
      } else if (command === 'paper' || command === 'layout' || command === 'midi' || command === 'markup' || command === 'version') {
        src.value();
      } else if (command === 'language' || command === 'include') {
        this.setLanguage(src.value());
      } else if (command !== undefined || /[{<]/.test(src.peek())) {
        src.at -= command === undefined ? 0 : command.length + 1;
        const before = src.at;
        this.readScore(false);
        src.at = Math.max(src.at, before + 1);
      } else {
        // the end of a \book, or notes without their braces
        const word = src.match(/[A-Za-z][\w',.]*|[\s\S]/y)![0];
        if (this.tell && !/[}"]/.test(word)) {
          this.wrong('outside', word, undefined);
        }
      }
    }
  }

  private setLanguage(text: string): void {
    const name = /"([a-z\u00e7]+)(?:\.ly)?"/.exec(text)?.[1];
    if (name === 'nederlands' || name === 'english' || name === 'deutsch') {
      this.language = name;
    } else if (name && /^(?:catalan|espanol|espa\u00f1ol|fran\u00e7ais|italiano|portugues|portugu\u00eas|vlaams)$/.test(name)) {
      this.language = 'romance';
    } else if (name && /^(?:arabic|norsk|suomi|svenska)$/.test(name)) {
      this.wrong('language', name, undefined);
    }
  }

  /** `name = …`: remembers where its value starts – it is read each time it is used – and steps over it. */
  private define(name: string): void {
    const { src } = this;
    const from = src.at;
    if (src.peek() === '#' && src.match(/#\(define-(?:music|scheme|void)-function/y)) {
      // a music function: its body between #{ and #}, its arguments counted by what they must be
      src.at = from;
      const whole = src.scheme();
      const body = whole.indexOf('#{');
      const [, names = '', checks = ''] = /define-\w+-function\s*(?:\(([^()]*)\)\s*)?\(((?:[^()]|\([^()]*\))*)\)/.exec(whole) ?? [];
      if (body >= 0) {
        const count = checks.match(/\([^()]*\)|[^\s()]+/g)?.length ?? 0;
        // older files name the parser and the place first
        const args = names.trim().split(/\s+/).slice(-count);
        this.variables.set(name, { at: from + body + 2, args: Array.from({ length: count }, (_, i) => args[i] ?? '') });
      }
      return;
    }
    this.variables.set(name, { at: from, args: [] });
    while (!src.end) {
      if (src.block() !== undefined) {
        // words and endings written right after belong to it
        if (!src.next(/(?=\\(?:addlyrics|alternative)\b)/y)) {
          return;
        }
      }
      if (/["#$]/.test(src.peek())) {
        src.value();
        // a string or a value is all there is, but `\\new Staff = "name" { … }` goes on
        if (!/^\s*\\/.test(src.text.slice(from, src.at))) {
          return;
        }
      } else if (src.match(/\\with\b/y)) {
        // settings, not yet the music
        src.value();
      } else if (!src.match(/\\?[^\s{}<>"#$\\]+/y)) {
        if (!src.match(/\\[^\s]|[<>}]/y) && src.end) {
          return;
        }
      }
      const after = src.at;
      src.space();
      // the next definition or block of the file: this one had no braces
      if (
        src.text.slice(after, src.at).includes('\n') &&
        src.match(/(?="?[A-Za-z][\w-]*"?\s*=|\\(?:score|header|book|bookpart|paper|layout|include|version|markup)\b)/y)
      ) {
        return;
      }
    }
  }

  private readHeader(into: Record<string, string>): void {
    const { src } = this;
    if (!src.next(/\{/y)) {
      return;
    }
    const from = src.at;
    src.until('}');
    const text = src.text.slice(from, src.at);
    for (const m of text.matchAll(/([A-Za-z]+)\s*=\s*(?:\\markup[^"\n]*)?"((?:[^"\\]|\\.)*)"/g)) {
      into[m[1]!] ??= m[2]!.replace(/\\(.)/g, '$1');
    }
  }

  private readScore(block: boolean): void {
    const { src } = this;
    this.score = { staves: [], instrument: '', chords: [], meters: [], keys: [], tempos: [], heard: false, checks: [] };
    this.staffIds = new Map();
    this.voiceIds = new Map();
    this.length = { value: 4, dots: 0, scale: 1 };
    const fresh = (): Context => ({ at: 0, factor: 1, mode: 'notes', transpose: 0, velocity: 80, group: '', mute: false });
    if (block) {
      if (!src.next(/\{/y)) {
        return;
      }
      const header: Record<string, string> = {};
      let midi = '';
      while (!src.end && !src.next(/\}/y)) {
        if (src.next(/\\header/y)) {
          this.readHeader(header);
        } else if (src.next(/\\layout\b/y)) {
          src.value();
        } else if (src.next(/\\midi\b/y)) {
          this.score.heard = true;
          midi = src.value();
        } else if (!this.song(fresh())) {
          src.at++;
        }
      }
      if (!this.score.tempos.length) {
        this.score.tempos.push(...tempoOf(midi));
      }
      this.score.instrument = header.instrument ?? header.piece ?? '';
      for (const key of ['title', 'composer']) {
        if (header[key]) {
          this.header[key] ??= header[key];
        }
      }
    } else {
      this.song(fresh());
    }
    if (this.score.staves.some((s) => s.voices.some((v) => v.notes.length))) {
      this.scores.push(this.score);
    } else if (this.score.staves.some((s) => s.voices.some((v) => v.beats.length))) {
      this.silent ??= this.score;
    }
  }

  /** A piece of music with the words written after it. */
  private song(ctx: Context): boolean {
    const any = this.music(ctx);
    while (this.src.next(/(?=\\addlyrics\b)/y)) {
      this.music(ctx);
    }
    return any;
  }

  // ——— music ———

  /** One piece of music: a note, a block, a command. Nothing (false) at the end of the block around it. */
  private music(ctx: Context): boolean {
    const { src } = this;
    src.space();
    if (src.end || /^(?:\}|>>|#\})/.test(src.peek(2))) {
      return false;
    }
    if (++this.depth > 300) {
      this.fail('loop', src.peek(20));
    }
    this.piece(ctx);
    this.depth--;
    return true;
  }

  private piece(ctx: Context): void {
    const { src } = this;
    const c = src.peek();
    if (c === '{') {
      src.at++;
      this.sequence(ctx, '}');
    } else if (src.peek(2) === '<<') {
      src.at += 2;
      this.together(ctx);
    } else if (c === '<') {
      src.at++;
      this.chord(ctx);
    } else if (c === '\\') {
      this.command(ctx);
    } else if (/[#$]/.test(c)) {
      // `$music`: what a music function was given
      const given = this.given.get(src.scheme().slice(1));
      if (given !== undefined) {
        this.use(ctx, { at: given, args: [] });
      }
    } else if (c === '"') {
      src.string();
    } else if (c === '~') {
      src.at++;
      this.last.forEach((s) => this.tie(ctx, s));
    } else if (c === '(' || c === ')') {
      src.at++;
      if (ctx.voice) {
        ctx.voice.slur = c === '(';
      }
    } else if (/[-^_]/.test(c)) {
      // something put over, under or on the note before: a finger, a text (of one word without quotes), a sign
      src.at++;
      src.space();
      if (!src.match(/[\d.>^_!+-]|[A-Za-z]+/y) && src.peek() === '"') {
        src.string();
      }
    } else if (/\d/.test(c)) {
      // a length alone: the note before again
      this.sound(ctx, this.repeat, this.readLength());
    } else if (/[a-zA-Z]/.test(c)) {
      this.word(ctx);
    } else if (c === '|') {
      src.at++;
      if (!ctx.mute) {
        this.score.checks.push(Math.round(ctx.at));
        this.measure(ctx);
      }
    } else if (!src.match(/:\d*/y)) {
      const sign = src.match(/[\s\S]/y)![0];
      if (this.tell && !/[[\]]/.test(sign)) {
        this.wrong('sign', sign, undefined);
      }
    }
  }

  /** Whether the bar that ends here is as long as the meter says. */
  private measure({ voice, at }: Context): void {
    if (!this.tell || !voice?.beats.length) {
      return;
    }
    const { meters, pickup = 0 } = this.score;
    const meterAt = (tick: number) => {
      const { tick: since, meter } = meters
        .filter((m) => m.tick <= tick)
        .reduce((a, b) => (b.tick >= a.tick ? b : a), {
          tick: 0,
          meter: [4, 4] as [number, number],
        });
      return { since: since || pickup, full: (meter[0] * WHOLE) / meter[1] };
    };
    const barOf = (tick: number) => {
      const { since, full } = meterAt(tick);
      return tick < since ? 0 : since + Math.floor((tick - since) / full) * full;
    };
    const from = voice.bar ?? barOf(voice.beats[0]!.tick);
    const to = Math.round(at);
    voice.bar = to;
    const want = from === 0 && pickup ? pickup : meterAt(from).full;
    const over = (to - from) % want;
    if (over > 1 && want - over > 1 && !meters.some((m) => m.tick > from && m.tick < to)) {
      this.tell(to - from > want ? 'long' : 'short', this.line);
    }
  }

  private sequence(ctx: Context, close: '}' | '#}'): void {
    while (this.music(ctx)) {
      // the next piece
    }
    if (!this.src.next(close === '}' ? /\}/y : /#\}/y) && !this.src.end) {
      this.wrong('sign', this.src.peek(2), undefined);
      this.src.at++;
    }
  }

  /** `<< … >>`: every part starts at the same time; after `\\` a part is a voice of its own. */
  private together(ctx: Context, close = />>/y): void {
    const start = ctx.at;
    let end = start;
    const inside = { ...ctx };
    while (true) {
      if (this.src.next(/\\\\/y)) {
        inside.voice = undefined;
        continue;
      }
      inside.at = start;
      if (!this.music(inside)) {
        break;
      }
      end = Math.max(end, inside.at);
      // a voice made for one part is not the next one's
      inside.mode = ctx.mode;
      inside.factor = ctx.factor;
    }
    if (!this.src.next(close) && !this.src.end) {
      this.wrong('sign', this.src.peek(2), undefined);
      this.src.at++;
    }
    ctx.at = end;
    ctx.relative = inside.relative;
    ctx.voice ??= inside.voice;
    ctx.staff ??= inside.staff;
  }

  private word(ctx: Context): void {
    const { src } = this;
    if (ctx.mode === 'chords') {
      this.chordSymbol(ctx);
      return;
    }
    const from = src.at;
    const word = src.match(/[a-zA-Zé]+(?:-(?:sharp|flat|natural)+)?/y)![0];
    if (word === 's') {
      // only room: often a frame of keys and meters beside the notes
      ctx.at += this.readLength() * ctx.factor;
      return;
    }
    if (word === 'r' || word === 'R') {
      this.sound(ctx, [], this.readLength());
      return;
    }
    if (word === 'q') {
      this.sound(ctx, this.repeat, this.readLength());
      return;
    }
    src.at = from;
    this.sound(ctx, [{ pitch: this.pitch(ctx) }], this.readLength());
  }

  /** A pitch with its octave marks – or a drum by its name. */
  private pitch(ctx: Context): number {
    const { src } = this;
    const word = src.match(/[a-zA-Zé]+(?:-(?:sharp|flat|natural)+)?/y)?.[0] ?? '';
    if (ctx.mode === 'drums') {
      return DRUMS.get(word) ?? this.wrong('drum', word, 38);
    }
    const name = noteName(word, this.language) ?? this.wrong('note', word, NO_NAME);
    // `a ,` is `a,`
    const marks = src.match(/(?:\s*[',])*/y)![0].replace(/\s/g, '');
    src.match(/[!?]*(?:=[',]*)?/y);
    const up = [...marks].reduce((sum, m) => sum + (m === "'" ? 1 : -1), 0);
    // places on the staff, seven an octave; c is C3
    let place = 21 + name.step;
    if (ctx.relative !== undefined) {
      // the nearest one: at most a fourth away
      place = ctx.relative + ((((name.step - ctx.relative + 3) % 7) + 7) % 7) - 3;
    }
    place += up * 7;
    if (ctx.relative !== undefined) {
      ctx.relative = place;
    }
    return (Math.floor(place / 7) + 1) * 12 + SEMITONES[name.step]! + name.alter + ctx.transpose;
  }

  /** A length – `4.`, `2*3/4`, `\breve` – or the last one again. In ticks, tuplets not counted. */
  private readLength(): number {
    const m = this.src.match(/(\d+|\\breve|\\longa)\s*(\.*)((?:\s*\*\s*\d+(?:\/\d+)?)*)/y);
    if (m) {
      const value = m[1] === '\\breve' ? 1 / 2 : m[1] === '\\longa' ? 1 / 4 : Number(m[1]);
      if (!Number.isInteger(Math.log2(value))) {
        return this.wrong('length', m[1]!, WHOLE / 4);
      }
      const scale = [...m[3]!.matchAll(/(\d+)(?:\/(\d+))?/g)].reduce((s, [, n, d]) => (s * Number(n)) / Number(d ?? 1), 1);
      this.length = { value, dots: m[2]!.length, scale };
    }
    const { value, dots, scale } = this.length;
    return (WHOLE / value) * (2 - 1 / 2 ** dots) * scale;
  }

  private sound(
    ctx: Context,
    pitches: { pitch: number; string?: number; techniques?: Technique[]; tied?: boolean }[],
    length: number,
  ): void {
    const { src } = this;
    src.match(/:\d*/y);
    const ticks = length * ctx.factor;
    const tick = Math.round(ctx.at);
    const end = Math.round(ctx.at + ticks);
    if (pitches.length) {
      this.repeat = pitches.map(({ pitch, string }) => ({ pitch, string }));
    }
    if (ctx.mute) {
      this.last = [];
      ctx.at += ticks;
      return;
    }
    const voice = this.voiceOf(ctx);
    const before = voice.tied;
    voice.tied = new Map();
    this.last = pitches.map(({ pitch, string, techniques = [] }) => {
      const held = before.get(pitch);
      const note = held ?? { tick, durationTicks: 0, pitch: pitch + (ctx.staff?.sounds ?? 0), velocity: ctx.velocity };
      note.durationTicks = end - note.tick;
      if (!held) {
        voice.notes.push(note);
      }
      return { pitch, string, note, techniques: [...(held ? [{ type: 'tie' as const }] : []), ...this.pending, ...techniques] };
    });
    this.pending = [];
    if (this.last.some((s) => s.note.tick === tick)) {
      voice.places.push({ tick, slurred: voice.slur });
    }
    voice.beats.push({ tick, value: this.length.value, dots: this.length.dots, factor: ctx.factor, notes: this.last });
    ctx.at += ticks;
    pitches.forEach((p, i) => p.tied && this.tie(ctx, this.last[i]!));
  }

  private readonly tie = (ctx: Context, s: Sounding): void => {
    ctx.voice?.tied.set(s.pitch, s.note);
  };

  /** `<c e g>4`, with strings (`\5`), ties and signs on single notes. */
  private chord(ctx: Context): void {
    const { src } = this;
    const pitches: { pitch: number; string?: number; techniques: Technique[]; tied?: boolean }[] = [];
    let first: number | undefined;
    let next: Technique[] = [];
    while (!src.next(/>/y)) {
      src.space();
      if (src.end) {
        this.wrong('chordEnd', '<', undefined);
        break;
      }
      const now = pitches.at(-1);
      const string = src.match(/\\(\d+)/y);
      if (string) {
        if (now) {
          now.string = Number(string[1]);
        }
      } else if (src.peek() === '\\') {
        const command = src.match(/\\([A-Za-z]+|.)/y)![1]!;
        if (command === 'deadNote' || command === 'palmMute') {
          next.push({ type: command === 'deadNote' ? 'dead' : 'palmMute' });
        } else if (command === 'tweak') {
          src.next(/#'[\w-]+|[\w.-]+/y);
          src.value();
        } else if (ONE_ARGUMENT.has(command)) {
          src.value();
        } else if (now) {
          now.techniques.push(...this.sign(command));
        }
      } else if (src.match(/~/y)) {
        if (now) {
          now.tied = true;
        }
      } else if (/[a-zA-Z]/.test(src.peek())) {
        pitches.push({ pitch: this.pitch(ctx), techniques: next });
        next = [];
        first ??= ctx.relative;
      } else if (src.peek() === '"') {
        src.string();
      } else if (/[#$]/.test(src.peek())) {
        src.scheme();
      } else {
        src.at++;
      }
    }
    if (first !== undefined) {
      ctx.relative = first;
    }
    this.sound(ctx, pitches, this.readLength());
  }

  /** What a sign after a note means on a guitar. */
  private sign(command: string): Technique[] {
    return command === 'glissando'
      ? [{ type: 'slide' }]
      : command === 'harmonic'
        ? [{ type: 'harmonic' }]
        : command === 'laissezVibrer'
          ? [{ type: 'letRing' }]
          : [];
  }

  /** `\chordmode`: a4:m7/e. */
  private chordSymbol(ctx: Context): void {
    const { src } = this;
    const root = src.match(/[a-zA-Z]+(?:-(?:sharp|flat))?/y)?.[0] ?? '';
    const silent = root === 'r' || root === 's' || root === 'R';
    const name = silent ? undefined : (noteName(root, this.language) ?? this.wrong('note', root, NO_NAME));
    src.match(/[',]*/y);
    const ticks = this.readLength() * ctx.factor;
    const kind = src.match(/:([a-z0-9.+^-]*)/y)?.[1] ?? '';
    const bass = src.match(/\/\+?([a-z]+(?:-(?:sharp|flat))?)[',]*/y)?.[1];
    if (!ctx.mute) {
      const symbol = (note: { step: number; alter: number }) =>
        NAMES[(((SEMITONES[note.step]! + note.alter + ctx.transpose) % 12) + 12) % 12]!;
      const below = bass === undefined ? undefined : noteName(bass, this.language);
      const suffix = CHORDS.find(([, lily]) => lily === kind)?.[0] ?? kind;
      this.score.chords.push({ tick: Math.round(ctx.at), chord: name ? symbol(name) + suffix + (below ? `/${symbol(below)}` : '') : '' });
    }
    ctx.at += ticks;
  }

  // ——— staves and voices ———

  private staffOf(ctx: Context): Staff {
    if (!ctx.staff) {
      ctx.staff = { name: ctx.group, drums: ctx.mode === 'drums', voices: [], lyrics: [], brace: ctx.brace };
      this.score.staves.push(ctx.staff);
    }
    ctx.staff.drums ||= ctx.mode === 'drums';
    return ctx.staff;
  }
  private voiceOf(ctx: Context): Voice {
    const staff = this.staffOf(ctx);
    if (!ctx.voice) {
      ctx.voice = newVoice();
      staff.voices.push(ctx.voice);
    }
    return ctx.voice;
  }

  private tuningOf(text: string): number[] | undefined {
    const made = [...text.matchAll(/ly:make-pitch\s+(-?\d+)\s+([0-6])(?:\s+(NATURAL|SHARP|FLAT))?/g)].map(
      ([, octave, step, alter]) =>
        60 + Number(octave) * 12 + SEMITONES[Number(step)]! + (alter === 'SHARP' ? 1 : alter === 'FLAT' ? -1 : 0),
    );
    const written = /\\stringTuning\s*<([^>]*)>/.exec(text)?.[1];
    if (written !== undefined) {
      made.push(
        ...[...written.matchAll(/([a-z]+(?:-(?:sharp|flat))?)([',]*)/g)].map(([, word, marks]) => {
          const name = noteName(word!, this.language) ?? this.wrong('note', word!, NO_NAME);
          return 48 + SEMITONES[name.step]! + name.alter + 12 * [...marks!].reduce((sum, m) => sum + (m === "'" ? 1 : -1), 0);
        }),
      );
    }
    return made.length ? made.sort((a, b) => a - b) : TUNINGS[/([a-z-]+-tuning)/.exec(text)?.[1] ?? ''];
  }

  /** What `\with { … }` and `\set` say about a staff. */
  private describe(text: string, staff: Staff | undefined, ctx: Context): void {
    const name = /instrumentName\s*=\s*(?:#|\\markup[^"\n]*)?\s*"([^"]*)"/.exec(text)?.[1]?.trim();
    const instrument = /midiInstrument\s*=\s*#?\s*"([^"]*)"/.exec(text)?.[1];
    if (!staff) {
      ctx.group = name ?? ctx.group;
      return;
    }
    staff.name = name || staff.name;
    if (instrument !== undefined) {
      const program = INSTRUMENTS.indexOf(instrument.trim());
      staff.program = program >= 0 ? program : staff.program;
    }
    const strings = /stringTunings\s*=\s*([\s\S]*)/.exec(text)?.[1];
    if (strings && staff.tuning) {
      staff.tuning = this.tuningOf(strings) ?? staff.tuning;
    }
  }

  /** `\new Staff = "name" \with { … } music`, and `\context`. */
  private newContext(ctx: Context): void {
    const { src } = this;
    const kind = src.next(/[A-Za-z]+/y)?.[0] ?? '';
    const id = src.next(/=\s*(?=["#A-Za-z])/y) ? src.value().replace(/^#?"|"$/g, '') : undefined;
    let settings = '';
    while (src.next(/\\with\b/y)) {
      settings += src.value();
    }
    const inside: Context = { ...ctx };
    if (kind === 'Lyrics') {
      if (src.next(/(?=\\lyricsto\b)/y)) {
        this.command(ctx);
      } else if (!src.next(/(?=\\(?:new|context)\b|>>|\})/y)) {
        // without words it only says where they will stand
        src.value();
        src.block();
      }
      return;
    }
    if (/^(?:Dynamics|FiguredBass|FretBoards|Devnull|NoteNames|NullVoice|CueVoice|GregorianTranscription\w*)$/.test(kind)) {
      inside.mute = true;
      inside.staff = undefined;
      inside.voice = undefined;
    } else if (/^(?:Staff|RhythmicStaff|DrumStaff|TabStaff|VaticanaStaff|MensuralStaff)$/.test(kind)) {
      const known = id === undefined ? undefined : this.staffIds.get(id);
      const staff: Staff = known ?? { name: ctx.group, drums: kind === 'DrumStaff', voices: [], lyrics: [], brace: ctx.brace };
      if (!known) {
        this.score.staves.push(staff);
        if (kind === 'TabStaff') {
          staff.tuning = STANDARD;
        }
      }
      if (id !== undefined) {
        this.staffIds.set(id, staff);
      }
      inside.staff = staff;
      inside.voice = undefined;
      this.describe(settings, staff, inside);
    } else if (kind.endsWith('Voice')) {
      inside.voice = id === undefined ? undefined : this.voiceIds.get(id);
      if (!inside.voice || !this.staffOf(inside).voices.includes(inside.voice)) {
        inside.voice = undefined;
        const voice = this.voiceOf(inside);
        // of voices with one name the first with notes takes the words
        if (id !== undefined && !this.voiceIds.get(id)?.notes.length) {
          this.voiceIds.set(id, voice);
        }
      }
      ctx.staff ??= inside.staff;
    } else {
      if (/^(?:Piano|Grand)Staff$/.test(kind)) {
        inside.brace = {};
      }
      this.describe(settings, undefined, inside);
    }
    this.music(inside);
    ctx.at = inside.at;
    ctx.relative = inside.relative;
    if (kind.endsWith('Voice')) {
      ctx.voice ??= inside.voice;
    } else if (kind.endsWith('Staff')) {
      this.sung = inside.voice ?? inside.staff?.voices.find((v) => v.notes.length) ?? this.sung;
    }
  }

  // ——— words ———

  /** The words of `{ … }`, `\lyricmode { … }` or a variable, as they are written. */
  private words(): string[] {
    const { src } = this;
    src.next(/\\lyric(?:mode|s)\b/y);
    src.space();
    if (src.next(/\\(?:new|context)\s+Lyrics\b/y)) {
      if (src.next(/=/y)) {
        src.value();
      }
      while (src.next(/\\with\b/y)) {
        src.value();
      }
      return this.words();
    }
    const variable = src.match(/\\([A-Za-z]+(?:[-_][A-Za-z]+)*)/y)?.[1];
    if (variable !== undefined) {
      const value = this.variables.get(variable);
      if (!value || ++this.depth > 300) {
        return [];
      }
      const back = src.at;
      src.at = value.at;
      const words = this.words();
      src.at = back;
      this.depth--;
      return words;
    }
    if (!src.match(/\{/y)) {
      src.block();
      return [];
    }
    const out: string[] = [];
    while (!src.end && !src.next(/\}/y)) {
      src.space();
      const text = src.string();
      if (text !== undefined) {
        out.push(text);
      } else if (src.peek() === '{') {
        out.push(...this.words());
      } else if (src.peek() === '\\') {
        const command = src.match(/\\([A-Za-z]+|.)/y)![1]!;
        if (command === 'set' || command === 'override') {
          src.next(/[\w.\s'#-]+=/y);
          src.value();
        } else if (command === 'unset' || command === 'revert') {
          src.next(/[\w.-]+/y);
        } else if (command === 'skip') {
          src.next(/\d+\.*/y);
          out.push('_');
        } else if (command === 'repeat') {
          src.next(/\w+\s+\d+/y);
        } else if (this.variables.has(command)) {
          src.at -= command.length + 1;
          out.push(...this.words());
        } else if (command === 'markup') {
          out.push(/"([^"]*)"/.exec(src.value())?.[1] ?? '_');
        }
      } else if (/[#$]/.test(src.peek())) {
        src.scheme();
      } else {
        // a word may carry a length of its own
        const word = src.match(/[^\s{}"\\]+/y)?.[0];
        if (word === undefined) {
          src.at++;
        } else if (!/^\d+\.*$/.test(word)) {
          out.push(word.replace(/(\D)\d+\.*$/, '$1'));
        }
      }
    }
    return out;
  }

  /** Puts words on a voice's notes: a syllable each, `--` within a word, `_` for a note without one. */
  private sing(voice: Voice | undefined, on: Staff | undefined, words: string[], score: Score): void {
    const staff = on ?? score.staves.find((s) => voice && s.voices.includes(voice));
    if (!voice || !staff || !words.length || (staff.singer && staff.singer !== voice)) {
      return; // of several voices on a staff the first
    }
    staff.singer = voice;
    const verse = (staff.verses = (staff.verses ?? 0) + 1);
    const places = voice.places.filter((p) => !p.slurred);
    let i = 0;
    for (const word of words) {
      if (word === '--') {
        const before = staff.lyrics.at(-1);
        if (before) {
          before.text = before.text.trimEnd();
        }
      } else if (word !== '__') {
        const place = places[i++];
        if (!place) {
          return;
        }
        if (word !== '_' && word.trim()) {
          staff.lyrics.push({ tick: place.tick, text: `${word.replace(/~|_/g, ' ')} `, ...(verse > 1 && { verse }) });
        }
      }
    }
  }

  // ——— commands ———

  private grace(ctx: Context): void {
    const inside = { ...ctx, mute: true };
    this.music(inside);
    ctx.relative = inside.relative;
  }

  private command(ctx: Context): void {
    const { src } = this;
    const name = src.match(/\\([A-Za-z]+(?:[-_][A-Za-z]+)*)/y)?.[1];
    if (name === undefined) {
      // \1 the string of the note before; \( \< \! and others say nothing here
      const string = src.match(/\\(\d+)/y);
      if (string) {
        this.last.forEach((s) => (s.string = Number(string[1])));
      } else {
        src.at += 2;
      }
      return;
    }
    const variable = this.variables.get(name);
    if (variable) {
      this.use(ctx, variable);
      return;
    }
    if (ONE_ARGUMENT.has(name)) {
      const value = src.value();
      if (name === 'language') {
        this.setLanguage(value);
      }
      return;
    }
    if (VELOCITIES[name] !== undefined) {
      const velocity = VELOCITIES[name];
      ctx.velocity = velocity;
      // written after the first note it is for
      if (ctx.voice?.beats.at(-1)?.notes === this.last) {
        this.last.filter((l) => !l.techniques.some((t) => t.type === 'tie')).forEach((l) => (l.note.velocity = velocity));
      }
      return;
    }
    switch (name) {
      case 'relative':
      case 'fixed': {
        const inside = { ...ctx };
        // without a pitch the first note stands as if it were written alone; before LilyPond 2.18 it counted from middle c
        inside.relative = this.old ? 28 : 24;
        if (src.next(/(?=[a-z])/y)) {
          const start = { ...ctx, relative: undefined, transpose: 0, mode: 'notes' as const };
          const pitch = this.pitch(start);
          const from = src.text.slice(0, src.at).match(/([a-z]+(?:-(?:sharp|flat))?)[',]*$/)?.[1] ?? 'c';
          const step = noteName(from, this.language)?.step ?? 0;
          const octave = Math.floor((pitch - (noteName(from, this.language)?.alter ?? 0)) / 12) - 1;
          if (name === 'fixed') {
            inside.relative = undefined;
            inside.transpose += (octave - 3) * 12;
          } else {
            inside.relative = octave * 7 + step;
          }
        }
        this.music(inside);
        this.take(ctx, inside);
        break;
      }
      case 'transposition':
        // what a written c' sounds like on this instrument
        src.space();
        this.staffOf(ctx).sounds = this.pitch({ ...ctx, relative: undefined, transpose: 0, mode: 'notes' }) - 60;
        break;
      case 'transpose': {
        const pitchAt = () => {
          src.space();
          return this.pitch({ ...ctx, relative: undefined, transpose: 0, mode: 'notes' });
        };
        const from = pitchAt();
        const inside = { ...ctx, transpose: ctx.transpose + pitchAt() - from };
        this.music(inside);
        this.take(ctx, inside);
        ctx.relative = inside.relative;
        break;
      }
      case 'chordmode':
      case 'chords':
      case 'drummode':
      case 'drums':
      case 'notemode': {
        const inside: Context = { ...ctx, mode: name.startsWith('chord') ? 'chords' : name.startsWith('drum') ? 'drums' : 'notes' };
        if (name === 'chords' || name === 'drums') {
          inside.staff = undefined;
          inside.voice = undefined;
        }
        this.music(inside);
        this.take(ctx, inside);
        break;
      }
      case 'new':
      case 'context':
        this.newContext(ctx);
        break;
      case 'addlyrics': {
        const voice = ctx.voice ?? this.sung;
        this.songs.push({ staff: ctx.staff, voice: () => voice, words: this.words(), score: this.score });
        break;
      }
      case 'lyricsto': {
        const id = src.value().replace(/^#?"|"$/g, '');
        const voices = this.voiceIds;
        this.songs.push({ voice: () => voices.get(id), words: this.words(), score: this.score });
        break;
      }
      case 'lyricmode':
      case 'lyrics':
      case 'figuremode':
      case 'figures':
        src.value();
        break;
      case 'grace':
      case 'acciaccatura':
      case 'appoggiatura':
      case 'slashedGrace':
        this.grace(ctx);
        break;
      case 'afterGrace':
        src.next(/\d+\/\d+/y);
        this.music(ctx);
        this.grace(ctx);
        break;
      case 'tuplet':
      case 'times': {
        const m = src.next(/(\d+)\/(\d+)/y);
        const ratio = m ? Number(m[1]) / Number(m[2]) : 1;
        if (name === 'tuplet') {
          src.next(/\d+\.*(?=[\s{])/y);
        }
        const inside = { ...ctx, factor: ctx.factor * (name === 'tuplet' ? 1 / ratio : ratio) };
        this.music(inside);
        this.take(ctx, inside);
        ctx.relative = inside.relative;
        break;
      }
      case 'simultaneous':
      case 'sequential': {
        // the long names of << >> and { }
        if (src.next(/\{/y)) {
          if (name === 'sequential') {
            this.sequence(ctx, '}');
          } else {
            this.together(ctx, /\}/y);
          }
        }
        break;
      }
      case 'scaleDurations': {
        const [, n, d] = /(\d+)(?:\s*[./]\s*(\d+))?/.exec(src.value()) ?? [];
        const inside = { ...ctx, factor: (ctx.factor * Number(n ?? 1)) / Number(d ?? 1) };
        this.music(inside);
        this.take(ctx, inside);
        ctx.relative = inside.relative;
        break;
      }
      case 'shape':
        src.value();
        src.next(/[A-Z][\w.]*/y);
        break;
      case 'offset':
        src.next(/[\w-]+/y);
        src.value();
        src.next(/[A-Z][\w.]*/y);
        break;
      case 'repeat': {
        const [, kind, n] = src.next(/"?([a-z]+)"?\s*(\d+)/y) ?? [];
        // a volta plays once, like everywhere in Tonwerk's readers
        const times = kind === 'volta' || kind === 'segno' ? 1 : Math.min(512, Math.max(1, Number(n ?? 1)));
        const start = { at: src.at, relative: ctx.relative, length: this.length };
        for (let i = 0; i < times; i++) {
          src.at = start.at;
          ctx.relative = start.relative;
          this.length = start.length;
          this.music(ctx);
        }
        break;
      }
      case 'key': {
        src.space();
        const word = src.match(/[a-z]+(?:-(?:sharp|flat))?/y)?.[0] ?? '';
        const tonic = noteName(word, this.language) ?? this.wrong('note', word, NO_NAME);
        const mode = src.next(/\\([a-z]+)/y)?.[1] ?? 'major';
        const minor = mode === 'minor' || mode === 'aeolian';
        const pitch = SEMITONES[tonic.step]! + tonic.alter + ctx.transpose + (MODES[mode] ?? 0);
        this.score.keys.push({ tick: Math.round(ctx.at), tonic: ((pitch % 12) + 12) % 12, mode: minor ? 'minor' : 'major' });
        break;
      }
      case 'time': {
        if (src.next(/(?=#)/y)) {
          src.scheme();
        }
        const m = src.next(/(?:[\d,+]+\s+)?(\d+)\/(\d+)/y);
        if (m) {
          this.score.meters.push({ tick: Math.round(ctx.at), meter: [Number(m[1]), Number(m[2])] });
        }
        break;
      }
      case 'tempo': {
        src.space();
        if (/["\\A-Z]/.test(src.peek())) {
          src.value();
        }
        const m = src.next(/(\d+)\s*(\.*)\s*=\s*#?(\d+)(?:\s*-\s*\d+)?/y);
        if (m) {
          const quarters = (4 / Number(m[1])) * (2 - 1 / 2 ** m[2]!.length);
          this.score.tempos.push({ tick: Math.round(ctx.at), bpm: Math.round(Number(m[3]) * quarters * 100) / 100 });
        }
        break;
      }
      case 'partial': {
        const kept = this.length;
        src.space();
        const ticks = this.readLength();
        this.length = kept;
        if (ctx.at === 0) {
          this.score.pickup = ticks;
        }
        break;
      }
      case 'skip': {
        const kept = this.length;
        src.space();
        ctx.at += this.readLength() * ctx.factor;
        this.length = kept;
        break;
      }
      case 'rest': {
        // a4\rest: a rest at the height of that note
        const beat = ctx.voice?.beats.at(-1);
        if (ctx.voice && beat) {
          ctx.voice.notes = ctx.voice.notes.filter((n) => !beat.notes.some((s) => s.note === n));
          ctx.voice.places = ctx.voice.places.filter((p) => p.tick !== beat.tick);
          beat.notes = [];
        }
        break;
      }
      case 'set':
      case 'override': {
        const from = src.at;
        src.next(/[\w.\s-]+(?:#'[\w-]+\s*)*=/y);
        src.value();
        if (name === 'set') {
          this.describe(src.text.slice(from, src.at), ctx.staff ?? (ctx.voice ? this.staffOf(ctx) : undefined), ctx);
        }
        break;
      }
      case 'unset':
      case 'revert':
      case 'omit':
      case 'hide':
        src.next(/[\w.-]+(?:\s*#'[\w-]+)*/y);
        break;
      case 'tweak':
        src.next(/#'[\w-]+|[\w.-]+/y);
        src.value();
        break;
      case 'change':
        src.next(/\w+\s*=/y);
        src.value();
        break;
      case 'markup':
        src.at -= 7;
        src.value();
        break;
      case 'deadNote':
      case 'palmMute':
        this.pending.push({ type: name === 'deadNote' ? 'dead' : 'palmMute' });
        break;
      default:
        this.last.forEach((s) => s.techniques.push(...this.sign(name)));
        if (!SILENT.test(name)) {
          this.tell?.('command', this.line, `\\${name}`);
        }
    }
  }

  /** What stays when the music inside is over: the time, and the staff and voice it was on. */
  private take(ctx: Context, inside: Context): void {
    ctx.at = inside.at;
    ctx.velocity = inside.velocity;
    if (inside.mode === ctx.mode || inside.mode === 'drums') {
      ctx.staff ??= inside.staff;
      ctx.voice ??= inside.voice;
    }
  }

  /** `\name`: the music it stands for, read here. */
  private use(ctx: Context, { at, args }: { at: number; args: string[] }): void {
    const { src } = this;
    const outside = this.given;
    if (args.length) {
      this.given = new Map();
    }
    for (const arg of args) {
      src.space();
      if (/[{\\]|<</y.test(src.peek(2))) {
        this.given.set(arg, src.at);
      }
      src.value();
    }
    const back = src.at;
    src.at = at;
    if (args.length || src.text.slice(at - 2, at) === '#{') {
      this.sequence(ctx, '#}');
    } else {
      this.song(ctx);
    }
    src.at = back;
    this.given = outside;
  }
}

/**
 * The scores that make the song: the parts, when each names its instrument; else the first – or, beside a page to print,
 * the one to hear (at its true height, repeats played out), unless it leaves something out.
 */
export function chosen([first, ...others]: Score[]): Score[] {
  if (!first) {
    return [];
  }
  if (first.instrument && others.every((s) => s.instrument && s.instrument !== first.instrument)) {
    return [first, ...others];
  }
  const poorer = (s: Score) =>
    sizeOf(s) < sizeOf(first) || (first.keys.length && !s.keys.length) || (first.meters.length && !s.meters.length);
  const complete = first.heard || first.staves.some((s) => s.tuning || s.lyrics.length);
  return [(complete ? undefined : others.find((s) => s.heard && !poorer(s))) ?? first];
}
export const sizeOf = (score: Score) => score.staves.reduce((sum, s) => sum + s.voices.reduce((n, v) => n + v.notes.length, 0), 0);

/** What a pickup leaves out of the first bar. */
export function lead({ meters, pickup }: Score): number {
  const meter = meters.find((m) => m.tick === 0)?.meter ?? [4, 4];
  return pickup === undefined ? 0 : Math.max(0, (meter[0] * WHOLE) / meter[1] - pickup);
}

/** The bars of the song: where each starts, and the end. */
export function barsOf(meters: { tick: number; meter: [number, number] }[], end: number) {
  const sorted = [...meters].sort((a, b) => a.tick - b.tick);
  const bars: { tick: number; meter: [number, number] }[] = [];
  let meter: [number, number] = [4, 4];
  for (let tick = 0; tick < end || !bars.length; tick += (meter[0] * WHOLE) / meter[1]) {
    // the last one written up to here
    meter = sorted.filter((m) => m.tick <= tick).at(-1)?.meter ?? meter;
    bars.push({ tick, meter });
  }
  return bars;
}

/** The tuplet that makes notes this much shorter: 3 in the time of 2 for 2/3. */
function tupletOf(factor: number): [number, number] | undefined {
  const notes = [3, 5, 6, 7, 9, 10, 11, 12, 13].find((n) => Math.abs(n * factor - Math.round(n * factor)) < 1e-6);
  return notes && Math.abs(factor - 1) > 1e-6 ? [notes, Math.round(notes * factor)] : undefined;
}

/** Frets for a beat: on the strings written, else each note on the highest free string that reaches it. */
function fretted(beat: Beat, tuning: number[]): TabNote[] {
  const taken = new Set<number>();
  const place = (s: Sounding) => {
    const written = s.string === undefined ? -1 : tuning.length - s.string;
    if (tuning[written] !== undefined && tuning[written] <= s.pitch) {
      return written;
    }
    for (let i = tuning.length - 1; i >= 0; i--) {
      if (!taken.has(i) && tuning[i]! <= s.pitch) {
        return i;
      }
    }
    return -1;
  };
  return [...beat.notes]
    .sort((a, b) => Number(b.string !== undefined) - Number(a.string !== undefined) || b.pitch - a.pitch)
    .flatMap((s) => {
      const string = place(s);
      if (string < 0) {
        return [];
      }
      taken.add(string);
      return [{ string, fret: s.pitch - tuning[string]!, ...(s.techniques.length ? { techniques: s.techniques } : {}) }];
    })
    .sort((a, b) => a.string - b.string);
}

/**
 * A LilyPond file (`.ly`) → a Tonwerk `Project`, with a reader of our own for the part of the language songs are written
 * in (LilyPond is GPL: no code taken): variables and simple music functions; `\relative`, `\fixed`, `\transpose`;
 * notes in Dutch, English and German names, chords, rests, ties, tuplets, unfolded repeats; staves, voices, drums
 * (`\drummode`), tabs (`TabStaff` with its tuning), chord names (`\chordmode`), words (`\addlyrics`, `\lyricsto`); key,
 * meter, tempo, the two hands of a `PianoStaff`, pickup, dynamics, instruments and names.
 * shortcut: `\repeat volta` and its endings play once, grace notes are left out,
 * other Scheme is stepped over; of several `\score` blocks the first, or the one to hear – unless each names its
 * instrument: then they are the parts of one song.
 */
export function readLilyPond(text: string, build: Build, source: { importer: string; fileName?: string }): Project {
  const reader = new Reader(text);
  const parts = reader.scores.length || !reader.silent ? chosen(reader.scores) : [reader.silent];
  const [first] = parts;
  if (!first) {
    throw new Error('a LilyPond file without notes Tonwerk can read');
  }
  const project = build.newProject(reader.header.title || source.fileName?.replace(/\.[^.]+$/, '') || 'Song');
  project.artist = reader.header.composer || undefined;
  project.meta.source = { importer: source.importer, fileName: source.fileName };

  // a pickup fills the end of a first bar, so every later bar starts where a bar starts
  const shift = lead(first);
  const placed = (tick: number) => tick + shift;
  /** Of what every part says, each time once; what stands at the start stays there. */
  const once = <T extends { tick: number }>(list: T[]) =>
    list
      .filter((e, i) => list.findIndex((o) => o.tick === e.tick) === i)
      .map((e) => ({ ...e, tick: e.tick === 0 ? 0 : placed(e.tick) }))
      .sort((a, b) => a.tick - b.tick);
  const meters = once(parts.flatMap((p) => p.meters));
  const staves = parts.flatMap((p) => p.staves.map((s) => ({ ...s, name: s.name || p.instrument })));
  const sounding = staves.filter((s) => s.voices.some((v) => (reader.scores.length ? v.notes : v.beats).length));
  // the last bar may be one of rests
  const ends = (v: Voice) => [...v.notes.map((n) => n.tick + n.durationTicks), ...v.beats.map((b) => b.tick + 1)];
  const end = placed(sounding.flatMap((s) => s.voices.flatMap(ends)).reduce((a, b) => Math.max(a, b)));
  const bars = barsOf(meters, end);
  const last = bars.at(-1)!;
  const length = last.tick + (last.meter[0] * WHOLE) / last.meter[1];

  project.meterMap = bars.flatMap(({ meter: [numerator, denominator] }, bar) => {
    const before = bars[bar - 1]?.meter;
    return before && before[0] === numerator && before[1] === denominator ? [] : [{ bar, numerator, denominator }];
  });
  const changed = <T>(list: T[], same: (a: T, b: T) => boolean) => list.filter((e, i) => i === 0 || !same(e, list[i - 1]!));
  project.tempoMap = changed(once(parts.flatMap((p) => p.tempos)), (a, b) => a.bpm === b.bpm);
  if (project.tempoMap[0]?.tick !== 0) {
    project.tempoMap.unshift({ tick: 0, bpm: 120 });
  }
  // a drum part has a key of its own that means nothing
  const pitched = parts.filter((p) => p.staves.some((s) => !s.drums));
  project.keyMap = changed(
    once((pitched.length ? pitched : parts).flatMap((p) => p.keys)),
    (a, b) => a.tonic === b.tonic && a.mode === b.mode,
  );
  if (project.keyMap[0]?.tick !== 0) {
    project.keyMap.unshift({ tick: 0, tonic: 0, mode: 'major' });
  }
  const chords = parts.flatMap((p) => p.chords).map((c) => ({ ...c, tick: placed(c.tick) }));
  const symbols = changed(
    chords.sort((a, b) => a.tick - b.tick).filter((c, i) => c.chord || i > 0),
    (a, b) => a.chord === b.chord,
  );
  if (symbols.length) {
    project.chords = symbols;
  }

  const notesOf = (s: Staff) => s.voices.flatMap((v) => v.notes).sort((a, b) => a.tick - b.tick || a.pitch - b.pitch);
  const print = (s: Staff) =>
    notesOf(s)
      .map((n) => `${n.tick}:${n.durationTicks}:${n.pitch}`)
      .join();
  // strings all of one pitch are no strings: TuxGuitar writes drums so, each at its General MIDI number
  for (const s of sounding.filter((o) => o.tuning && new Set(o.tuning).size === 1)) {
    for (const o of sounding.filter((t) => print(t) === print(s))) {
      o.drums = true;
    }
  }
  // a tab under its own notation is one part: the tab, when its strings are those of an instrument
  const real = (tuning: number[]) => tuning[0]! >= 16 && tuning.at(-1)! <= 80 && new Set(tuning).size > 1;
  const kept = sounding.filter((s) => {
    const twin = sounding.find((o) => o !== s && !o.tuning !== !s.tuning && print(o) === print(s));
    if (!twin) {
      return true;
    }
    if (s.tuning) {
      return real(s.tuning) && !twin.drums;
    }
    twin.name ||= s.name;
    twin.program ??= s.program;
    if (!twin.lyrics.length) {
      twin.lyrics = s.lyrics;
    }
    return !(real(twin.tuning!) && !s.drums);
  });
  const played = kept.map((s) => ({ ...s, notes: notesOf(s) }));
  project.tracks = joinHands(played, (s) => (s.tuning ? undefined : s.brace)).map((staff, index) => {
    const name = staff.name || `Track ${index + 1}`;
    const { tuning } = staff;
    if (tuning && !staff.drums) {
      const tab = build.newTrack('tab', name, index) as TabTrack;
      const [upper, lower] = staff.voices.filter((v) => (reader.scores.length ? v.notes : v.beats).length);
      const beatsOf = (voice: Voice, b: number) => {
        const [from, to] = [bars[b]!.tick, bars[b + 1]?.tick ?? Infinity];
        let beats: TabBeat[] = [];
        for (const beat of voice.beats.filter(({ tick }) => placed(tick) >= from && placed(tick) < to)) {
          const chord = voice === upper ? project.chords?.find((c) => c.tick === placed(beat.tick))?.chord : undefined;
          const tuplet = tupletOf(beat.factor);
          // a voice may begin later in the bar, or leave a gap
          beats = wholeBar(beats, placed(beat.tick) - from);
          beats.push({
            duration: Math.min(64, Math.max(1, beat.value)),
            dots: Math.min(2, beat.dots),
            ...(tuplet && { tuplet }),
            rest: !beat.notes.length,
            notes: fretted(beat, tuning),
            ...(chord ? { chord } : {}),
          });
        }
        return beats;
      };
      const bass = tuning[0]! < 36 && tuning.length <= 6;
      return {
        ...tab,
        name,
        instrument: bass ? 'bass' : 'guitar',
        tuning,
        capo: 0,
        sound: { gmProgram: staff.program ?? (bass ? 33 : 25) },
        measures: bars.map((_, b) => {
          const below = lower && beatsOf(lower, b);
          return { beats: beatsOf(upper!, b), ...(below?.some((beat) => beat.notes.length) && { second: below }) };
        }),
      } satisfies TabTrack;
    }
    const track = build.newTrack('instrument', name, index) as InstrumentTrack;
    return {
      ...track,
      name,
      instrument: staff.drums ? { instrumentId: GM_DRUMS } : { gmProgram: staff.program ?? 0 },
      clips: [
        {
          id: crypto.randomUUID(),
          startTick: 0,
          lengthTicks: length,
          notes: staff.notes.map((n) => ({ ...n, tick: placed(n.tick) })),
        },
      ],
      ...(staff.lyrics.length ? { lyrics: staff.lyrics.map((l) => ({ ...l, tick: placed(l.tick) })).sort((a, b) => a.tick - b.tick) } : {}),
    } satisfies InstrumentTrack;
  });
  return project;
}
