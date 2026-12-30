import { DYNAMICS, GM_DRUMS, joinHands, PPQ, type Lyric, type Note, type Project, type ServiceMap, type TextProblem } from '@/plugin-api';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type InstrumentTrack = Extract<Project['tracks'][number], { kind: 'instrument' }>;

/** Semitones of the letters above C, and their place in the circle of fifths. */
const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const FIFTHS: Record<string, number> = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 };
/** How far each mode lies from major, in fifths. */
const MODES: [prefix: string, offset: number][] = [
  ['maj', 0],
  ['ion', 0],
  ['mix', -1],
  ['dor', -2],
  ['aeo', -3],
  ['min', -3],
  ['m', -3],
  ['phr', -4],
  ['lyd', 1],
  ['loc', -5],
];
const SHARPS = 'FCGDAEB';
/** Signs that may stand between notes and are left out: decorations, spacing, line ends. */
const LEFT_OUT = /[\s.~`H-Wuvy$&*\\;-]/;

/** A tune of the file: `X:` starts one, and a `K:` line ends its header. */
export const isAbc = (text: string) => /^X:\s*\d*/m.test(text) && /^K:/m.test(text);

/** "3/4" → 0.75; "C" common time; "C|" cut time. */
function meterOf(value: string): [number, number] | undefined {
  const v = value.trim();
  if (v === 'C') {
    return [4, 4];
  }
  if (v === 'C|') {
    return [2, 2];
  }
  const m = /^(\d+)(?:\+\d+)*\/(\d+)/.exec(v);
  return m ? [Number(m[1]), Number(m[2])] : undefined;
}

/** A key line: the accidental of each letter, and the key as fifths with major or minor. */
function keyOf(value: string): { fifths: number; minor: boolean; drums: boolean } {
  const v = value.trim();
  if (/clef=perc/i.test(v)) {
    return { fifths: 0, minor: false, drums: true };
  }
  const m = /^([A-G])([#b]?)\s*([A-Za-z]*)/.exec(v);
  if (!m) {
    return { fifths: 0, minor: false, drums: false };
  }
  const mode = m[3]!.toLowerCase();
  const offset = MODES.find(([prefix]) => (prefix === 'm' ? mode === 'm' : mode.startsWith(prefix)))?.[1] ?? 0;
  const fifths = FIFTHS[m[1]!]! + (m[2] === '#' ? 7 : m[2] === 'b' ? -7 : 0) + offset;
  return { fifths, minor: offset === -3, drums: false };
}

const keyAccidentals = (fifths: number) => {
  const alter: Record<string, number> = {};
  for (let i = 0; i < Math.abs(fifths) && i < 7; i++) {
    alter[fifths > 0 ? SHARPS[i]! : SHARPS[6 - i]!] = fifths > 0 ? 1 : -1;
  }
  return alter;
};

/** A length after a note: "2", "/2", "/", "//", "3/2" – a factor of the unit length. */
function lengthOf(text: string): number {
  if (!text) {
    return 1;
  }
  const m = /^(\d*)(\/*)(\d*)$/.exec(text);
  if (!m) {
    return 1;
  }
  const num = m[1] ? Number(m[1]) : 1;
  if (!m[2]) {
    return num;
  }
  const den = m[3] ? Number(m[3]) : 2 ** m[2].length;
  return num / den;
}

interface Voice {
  id: string;
  name: string;
  program?: number;
  drums: boolean;
  notes: Note[];
  lyrics: Lyric[];
  /** The notes the next `w:` line puts words on: one per sung note, in order. */
  sung: Note[];
  /** How many `w:` lines those notes have: a verse each. */
  verses: number;
  velocity: number;
  at: number;
  bar: number;
  /** Where the bar began. */
  from: number;
  /** Notes tied over, by pitch. */
  tied: Map<number, Note>;
  /** Open slurs `(`, and the notes that came last: the end of a slur is bound to nothing. */
  slurs: number;
  last: Note[];
  key: Record<string, number>;
}

/**
 * ABC notation (abcnotation.com, standard 2.1) → a Tonwerk `Project`, with a reader of our own: the first tune of
 * the file. Header (`T:` title, `C:` composer, `M:` meter, `L:` unit, `Q:` tempo, `K:` key and mode), voices (`V:`,
 * with `%%MIDI program` and channel 10 as drums), notes with accidentals and octaves, lengths, rests, chords `[CEG]`,
 * two voices in a brace (`%%score {1 2}`) as the hands of one part, ties, slurs, staccato, broken rhythm (`>`, `<`), tuplets, chord symbols (`"Am"`), lyrics (`w:`), inline fields (`[M:3/4]`).
 * `tell` hears of what is left out because it is no ABC, and of bars that are too long or too short.
 * shortcut: repeats are played once and first and second endings both; decorations and grace notes are left out.
 */
export function readAbc(
  text: string,
  build: Build,
  source: { importer: string; fileName?: string },
  tell: (problem: TextProblem) => void = () => {},
): Project {
  const lines = text.replace(/\r/g, '').split('\n');
  const start = lines.findIndex((l) => l.startsWith('X:'));
  const tune = lines.slice(Math.max(0, start));
  const next = tune.findIndex((l, i) => i > 0 && l.startsWith('X:'));
  const body = next > 0 ? tune.slice(0, next) : tune;

  let lineNo = Math.max(0, start);
  const problem = (what: string, params?: Record<string, unknown>, error = true) =>
    tell({ line: lineNo, text: `format-abc.problems.${what}`, ...(params && { params }), ...(error && { error }) });

  const project = build.newProject(source.fileName?.replace(/\.[^.]+$/, '') || 'Tune');
  project.meta.source = { importer: source.importer, fileName: source.fileName };
  project.tempoMap = [{ tick: 0, bpm: 120 }];
  project.meterMap = [];
  project.keyMap = [];
  const chords: { tick: number; chord: string }[] = [];
  let unit: number | undefined;
  let meter: [number, number] = [4, 4];
  let key = keyOf('C');
  let inHeader = true;
  let title = '';
  const voices = new Map<string, Voice>();
  const voiceOf = (id: string): Voice => {
    if (!voices.has(id)) {
      voices.set(id, {
        id,
        name: '',
        drums: key.drums,
        notes: [],
        lyrics: [],
        sung: [],
        verses: 0,
        velocity: 80,
        at: 0,
        bar: 0,
        from: 0,
        tied: new Map(),
        slurs: 0,
        last: [],
        key: keyAccidentals(key.fifths),
      });
    }
    return voices.get(id)!;
  };
  let voice = voiceOf('1');
  /** The voice that plays first: tempo, meter, key and chord symbols in the music come from it. */
  let lead: Voice | undefined;
  const first = () => !lead || voice === lead;
  /** Which brace of `%%score` a voice stands in. */
  const braces = new Map<string, number>();
  /** The meter of the bar the voice is in. */
  const meterHere = (): [number, number] => {
    const known = project.meterMap.filter((m) => m.bar <= voice.bar).sort((a, b) => a.bar - b.bar);
    const last = known.at(-1);
    return last ? [last.numerator, last.denominator] : meter;
  };
  const unitTicks = () => (unit ?? (meter[0] / meter[1] < 0.75 ? 1 / 16 : 1 / 8)) * PPQ * 4;

  function field(name: string, value: string): void {
    switch (name) {
      case 'T':
        title ||= value.trim();
        break;
      case 'C':
        project.artist ??= value.trim() || undefined;
        break;
      case 'L': {
        const m = /(\d+)\/(\d+)/.exec(value);
        if (m) {
          unit = Number(m[1]) / Number(m[2]);
        }
        break;
      }
      case 'M': {
        const m = meterOf(value);
        if (m) {
          meter = m;
          if (first() || inHeader) {
            const bar = inHeader ? 0 : voice.bar;
            project.meterMap = [...project.meterMap.filter((e) => e.bar !== bar), { bar, numerator: m[0], denominator: m[1] }];
          }
        }
        break;
      }
      case 'Q': {
        const m = /(?:(\d+)\/(\d+)\s*=\s*)?(\d+(?:\.\d+)?)\s*$/.exec(value.replace(/"[^"]*"/g, '').trim());
        if (m) {
          // the beat the tempo counts (a quarter when it is not given)
          const beat = m[1] ? Number(m[1]) / Number(m[2]) : 1 / 4;
          const bpm = Math.round(Number(m[3]) * beat * 4 * 100) / 100;
          const tick = inHeader ? 0 : voice.at;
          if (first() || inHeader) {
            project.tempoMap = [...project.tempoMap.filter((t) => t.tick !== tick), { tick, bpm }];
          }
        }
        break;
      }
      case 'K': {
        key = keyOf(value);
        if (!key.drums && (first() || inHeader)) {
          const tick = inHeader ? 0 : voice.at;
          const major = (((key.fifths * 7) % 12) + 12) % 12;
          project.keyMap = [
            ...project.keyMap.filter((k) => k.tick !== tick),
            { tick, tonic: key.minor ? (major + 9) % 12 : major, mode: key.minor ? 'minor' : 'major' },
          ];
        }
        // in the header the key is every voice's; in the music only the voice's own
        for (const v of inHeader ? voices.values() : [voice]) {
          v.key = keyAccidentals(key.fifths);
          v.drums ||= key.drums;
        }
        inHeader = false;
        break;
      }
      case 'V': {
        const [id = '1', ...rest] = value.trim().split(/\s+/);
        voice = voiceOf(id);
        const named = /(?:name|nm)="([^"]*)"/.exec(rest.join(' '));
        if (named) {
          voice.name = named[1]!;
        }
        if (/clef=perc/i.test(value)) {
          voice.drums = true;
        }
        break;
      }
      case 'w':
        words(value);
        break;
    }
  }

  /** A `w:` line: a syllable on each sung note of the music before it; the next one is the next verse. */
  function words(value: string): void {
    const verse = ++voice.verses;
    const sung = [...voice.sung];
    const tokens = value.trim().match(/[^\s-]+-?|-/g) ?? [];
    for (const token of tokens) {
      if (token === '|') {
        continue;
      }
      const note = sung.shift();
      if (!note) {
        break;
      }
      if (token === '*' || token === '_' || token === '-') {
        continue;
      }
      const hyphen = token.endsWith('-');
      const syllable = token.replace(/-$/, '').replace(/~/g, ' ').replace(/\\-/g, '-');
      voice.lyrics.push({ tick: note.tick, text: syllable + (hyphen ? '' : ' '), ...(verse > 1 && { verse }) });
    }
  }

  function music(line: string): void {
    lead ??= voice;
    if (voice.verses) {
      voice.sung = [];
      voice.verses = 0;
    }
    let barAlter: Record<string, number> = {};
    let broken = 1;
    let tuplet: { left: number; factor: number } | undefined;
    let pendingChord: string | undefined;
    let staccato = false;
    /** The bar before ended with a repeat. */
    let cut = false;
    /** In a second voice of the bar (`&`): where the first one ended. */
    let above: number | undefined;
    let i = 0;
    const add = (pitches: { pitch: number; tie: boolean }[], factor: number, rest: boolean) => {
      let f = factor * broken;
      broken = 1;
      if (tuplet) {
        f *= tuplet.factor;
        if (--tuplet.left <= 0) {
          tuplet = undefined;
        }
      }
      const ticks = Math.round(unitTicks() * f);
      const brace = lead && braces.get(lead.id);
      if (pendingChord !== undefined && above === undefined && (first() || (brace !== undefined && brace === braces.get(voice.id)))) {
        chords.push({ tick: voice.at, chord: pendingChord });
      }
      pendingChord = undefined;
      let sung: Note | undefined;
      const articulation = staccato ? 'staccato' : voice.slurs ? 'legato' : undefined;
      staccato = false;
      voice.last = [];
      for (const { pitch, tie } of rest ? [] : pitches) {
        const before = voice.tied.get(pitch);
        const note = before ?? { tick: voice.at, durationTicks: 0, pitch, velocity: voice.velocity, ...(articulation && { articulation }) };
        note.durationTicks += ticks;
        voice.last.push(note);
        if (!before) {
          voice.notes.push(note);
          sung ??= note;
        }
        voice.tied.delete(pitch);
        if (tie) {
          voice.tied.set(pitch, note);
        }
      }
      if (sung && above === undefined) {
        voice.sung.push(sung);
      }
      voice.at += ticks;
      return ticks;
    };
    /** One note at `i`: accidental, letter, octave marks, length; its pitch and the length factor. */
    const note = (): { pitch: number; factor: number; tie: boolean } | undefined => {
      const m = /^(\^\^|\^|__|_|=)?([A-Ga-g])([',]*)(\d*\/*\d*)(-?)/.exec(line.slice(i));
      if (!m) {
        return undefined;
      }
      i += m[0].length;
      const letter = m[2]!.toUpperCase();
      let octave = m[2] === letter ? 4 : 5;
      for (const c of m[3]!) {
        octave += c === "'" ? 1 : -1;
      }
      const marked = { '^^': 2, '^': 1, __: -2, _: -1, '=': 0 }[m[1] ?? ''];
      const place = `${letter}${octave}`;
      if (marked !== undefined) {
        barAlter[place] = marked;
      }
      const alter = barAlter[place] ?? voice.key[letter] ?? 0;
      return { pitch: (octave + 1) * 12 + STEPS[letter]! + alter, factor: lengthOf(m[4]!), tie: m[5] === '-' };
    };
    while (i < line.length) {
      const c = line[i]!;
      const rest = line.slice(i);
      if (c === '%') {
        break;
      }
      if (c === '"') {
        const end = line.indexOf('"', i + 1);
        if (end < 0) {
          problem('quote');
        }
        const content = line.slice(i + 1, end < 0 ? undefined : end);
        // annotations start with ^ _ < > @; the rest are chord symbols
        if (content && !/^[_^<>@]/.test(content)) {
          pendingChord = content.trim();
        }
        i = end < 0 ? line.length : end + 1;
        continue;
      }
      const inline = /^\[([A-Za-z]):([^\]]*)\]/.exec(rest);
      if (inline) {
        field(inline[1]!, inline[2]!);
        i += inline[0].length;
        continue;
      }
      if (c === '!' || c === '+') {
        const end = line.indexOf(c, i + 1);
        voice.velocity = DYNAMICS.find((d) => d.name === line.slice(i + 1, end))?.velocity ?? voice.velocity;
        i = end < 0 ? i + 1 : end + 1;
        continue;
      }
      if (c === '{') {
        const end = line.indexOf('}', i);
        i = end < 0 ? line.length : end + 1;
        continue;
      }
      if (c === '|' || c === ':' || (c === '[' && /^\[\d/.test(rest)) || c === ']') {
        const bar = /^(:*\|+\]?\d*|:+|\[\d+|\])/.exec(rest);
        voice.at = Math.max(voice.at, above ?? 0);
        above = undefined;
        if (/\|/.test(bar?.[0] ?? '') || c === ']') {
          barAlter = {};
          if (c !== ':' && voice.at > 0) {
            const [count, value] = meterHere();
            voice.bar++;
            const [ticks, full] = [voice.at - voice.from, (PPQ * 4 * count) / value];
            // the first bar may be a pick-up, and a repeat may cut one in two
            if (ticks > full || (ticks > 0 && ticks < full && voice.from > 0 && !/[:\]]/.test(rest.slice(0, 3)) && !cut)) {
              problem(ticks > full ? 'long' : 'short', undefined, false);
            }
            cut = /:/.test(bar?.[0] ?? '');
            voice.from = voice.at;
          }
        }
        i += bar?.[0].length || 1;
        continue;
      }
      if (c === '&') {
        above = Math.max(voice.at, above ?? 0);
        voice.at = voice.from;
        barAlter = {};
        i++;
        continue;
      }
      if (c === '(' && /^\((\d)/.test(rest)) {
        const m = /^\((\d)(?::(\d)?)?(?::(\d))?/.exec(rest)!;
        const p = Number(m[1]);
        const q = m[2] ? Number(m[2]) : ([0, 1, 3, 2, 3, 2, 2, 2, 3, 2][p] ?? 2);
        tuplet = { left: m[3] ? Number(m[3]) : p, factor: q / p };
        i += m[0].length;
        continue;
      }
      if (c === '(' || c === ')') {
        voice.slurs = Math.max(0, voice.slurs + (c === '(' ? 1 : -1));
        for (const n of voice.slurs || c === '(' ? [] : voice.last.filter((l) => l.articulation === 'legato')) {
          delete n.articulation;
        }
        i++;
        continue;
      }
      if (/^\.[\^_=A-Ga-g[]/.test(rest)) {
        staccato = true;
        i++;
        continue;
      }
      if (c === '>' || c === '<') {
        const count = /^[<>]+/.exec(rest)![0].length;
        const dotted = 2 - 1 / 2 ** count;
        // the note before was already laid: lengthen or shorten it and its follower
        const { last } = voice;
        const previous = last[0]?.durationTicks ?? 0;
        const factor = c === '>' ? dotted : 1 / 2 ** count;
        const change = Math.round(previous * factor) - previous;
        last.forEach((n) => (n.durationTicks += change));
        voice.at += change;
        broken = c === '>' ? 1 / 2 ** count : dotted;
        i += count;
        continue;
      }
      if (c === 'z' || c === 'x' || c === 'Z' || c === 'X') {
        const m = /^[zxZX](\d*\/*\d*)/.exec(rest)!;
        i += m[0].length;
        if (c === 'Z' || c === 'X') {
          const [count, value] = meterHere();
          voice.at += Math.round((count / value) * PPQ * 4 * (m[1] ? Number(m[1]) : 1));
        } else {
          add([], lengthOf(m[1]!), true);
        }
        continue;
      }
      if (c === '[') {
        i++;
        const notes: { pitch: number; factor: number; tie: boolean }[] = [];
        while (i < line.length && line[i] !== ']') {
          const n = note();
          if (n) {
            notes.push(n);
          } else {
            i++;
          }
        }
        if (i >= line.length) {
          problem('chord');
        }
        i++;
        const m = /^(\d*\/*\d*)(-?)/.exec(line.slice(i))!;
        i += m[0].length;
        add(
          notes.map((n) => ({ pitch: n.pitch, tie: n.tie || m[2] === '-' })),
          (notes[0]?.factor ?? 1) * lengthOf(m[1]!),
          false,
        );
        continue;
      }
      const n = note();
      if (n) {
        add([{ pitch: n.pitch, tie: n.tie }], n.factor, false);
        continue;
      }
      if (!LEFT_OUT.test(c)) {
        problem('sign', { word: c });
        // its length is no mistake of its own
        i += /^[\d/]*/.exec(line.slice(i + 1))![0].length;
      }
      i++;
    }
  }

  for (const raw of body) {
    lineNo++;
    const line = raw.trimEnd();
    const directive = /^%%MIDI\s+(program|channel)\s+(\d+)/i.exec(line);
    if (directive) {
      if (directive[1]!.toLowerCase() === 'program') {
        voice.program = Number(directive[2]);
      } else if (Number(directive[2]) === 10) {
        voice.drums = true;
      }
      continue;
    }
    const score = /^(?:%%|I:)(?:score|staves)\s+(.*)/.exec(line);
    if (score) {
      // shortcut: voices that share a staff, `{(1 2) 3}`, stay parts of their own; join them when someone opens such piano music
      [...score[1]!.matchAll(/\{([^{}]*)\}/g)].forEach(([, inside], brace) => {
        if (!inside!.includes('(')) {
          inside!.match(/[^\s|*[\]]+/g)?.forEach((id) => braces.set(id, brace));
        }
      });
      continue;
    }
    if (line.startsWith('%') || !line.trim()) {
      continue;
    }
    const header = /^([A-Za-z]):(.*)$/.exec(line);
    if (header) {
      field(header[1]!, header[2]!);
      continue;
    }
    if (!inHeader) {
      music(line.replace(/\\$/, ''));
    } else {
      problem('header');
    }
  }
  if (inHeader) {
    problem('key');
  }

  project.title = title || project.title;
  if (!project.meterMap.length || project.meterMap[0]!.bar !== 0) {
    project.meterMap.unshift({ bar: 0, numerator: meter[0], denominator: meter[1] });
  }
  project.meterMap.sort((a, b) => a.bar - b.bar);
  project.tempoMap.sort((a, b) => a.tick - b.tick);
  if (!project.keyMap.length) {
    project.keyMap = [{ tick: 0, tonic: 0, mode: 'major' }];
  }
  project.keyMap.sort((a, b) => a.tick - b.tick);
  if (chords.length) {
    project.chords = chords.filter((c, i) => chords.findIndex((o) => o.tick === c.tick) === i).sort((a, b) => a.tick - b.tick);
  }
  project.tracks = joinHands([...voices.values()], (v) => braces.get(v.id))
    .filter((v) => v.notes.length)
    .map((v, index) => {
      const track = build.newTrack('instrument', v.name || v.id, index) as InstrumentTrack;
      const end = Math.max(...v.notes.map((n) => n.tick + n.durationTicks));
      return {
        ...track,
        name: v.name || v.id,
        instrument: v.drums ? { instrumentId: GM_DRUMS } : { gmProgram: v.program ?? 0 },
        clips: [{ id: crypto.randomUUID(), startTick: 0, lengthTicks: end, notes: v.notes }],
        ...(v.lyrics.length ? { lyrics: v.lyrics.sort((a, b) => a.tick - b.tick) } : {}),
      } satisfies InstrumentTrack;
    });
  return project;
}
