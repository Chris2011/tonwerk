import {
  DRUM_NAMES,
  DYNAMICS,
  pitchClass,
  PPQ,
  tabBeatTicks,
  timelineOf,
  typedNote,
  type Note,
  type Project,
  type TextProblem,
} from '@/plugin-api';
import { STRINGS, timeOf } from './names';
import { LAST_FRET, readSound, stringsOf, type Sound } from './sounds';
import { toTracks, type Build, type Part, type TabBeat, type Voice } from './toTracks';

const REST = /^r/;
/** A length, one of a tuplet perhaps, and signs: `4.`, `:8`, `8t`, `16t5`, `2~`. */
const HOW = /^(?::?(\d+)(\.{0,2})(?:t(\d*)(?::(\d+))?)?)?([~*_]*)$/;
const TOKEN = /"[^"]*"?|\|[|:\]]*|\([^()|]*\)?[^\s|()"]*|[^\s|()"]+|./g;
const LENGTHS = [1, 2, 4, 8, 16, 32, 64];
/** On lines of their own; in the music `tempo=90`, `time=3/4` and `key=Am`. */
const TEXTS = ['title', 'by', 'part', 'words'];
const LINES = [...TEXTS, 'tempo', 'time', 'key', 'sound', 'tab', 'capo', 'right', 'left', 'first', 'second'];

/**
 * TonScript, Tonwerk's own way to write music as text: `c4 d e f | g2 g`. Whatever is wrong is left out and told by its
 * line, so there is always a song.
 */
export function parseTonScript(
  text: string,
  build: Build,
  source: { importer: string; fileName?: string },
): { project: Project; problems: TextProblem[] } {
  const problems: TextProblem[] = [];
  let line = 0;
  const tell = (what: string, word?: string, error = true) =>
    problems.push({
      line,
      text: `format-tonscript.problems.${what}`,
      ...(word !== undefined && { params: { word } }),
      ...(error && { error }),
    });

  const project = build.newProject(source.fileName?.replace(/\.[^.]+$/, '') || 'Song');
  project.meta.source = { importer: source.importer, fileName: source.fileName };
  project.tempoMap = [{ tick: 0, bpm: 120 }];
  project.meterMap = [{ bar: 0, numerator: 4, denominator: 4 }];
  project.keyMap = [{ tick: 0, tonic: 0, mode: 'major' }];
  let timeline = timelineOf(project);
  const chords: { tick: number; chord: string }[] = [];

  const newPart = (name = ''): Part => ({
    name,
    tuning: STRINGS.guitar!,
    instrument: 'guitar',
    capo: 0,
    notes: [],
    lyrics: [],
    voices: new Map(),
  });
  const parts = [newPart()];
  let part = parts[0]!;
  let own = '';
  const voiceOf = (id: string): Voice => {
    const known = part.voices.get(id);
    const fresh = (): Voice => ({
      at: 0,
      from: 0,
      length: { duration: 4, dots: 0 },
      velocity: DYNAMICS.find((d) => d.name === 'mf')!.velocity,
      beats: [],
      tied: new Map(),
      sung: [],
      verses: 0,
    });
    return known ?? part.voices.set(id, fresh()).get(id)!;
  };
  const here = () => voiceOf(own);

  /** Ends the bar: what follows begins at the next bar line, also where notes are missing or too many. */
  function endBar(voice: Voice): void {
    const end = timeline.barStart(timeline.bar(voice.from) + 1);
    if (voice.at !== voice.from) {
      if (voice.at !== end) {
        tell(voice.at > end ? 'long' : 'short', undefined, false);
      }
      voice.at = timeline.barStart(timeline.bar(Math.ceil(voice.at) - 1) + 1);
    }
    voice.from = voice.at;
  }

  function set(name: string, value: string): void {
    const lead = part === parts[0];
    const wrong = () => tell('value', value || name);
    const { at } = here();
    const change = <E extends { tick: number }>(map: E[], entry: E) =>
      [...map.filter((e) => e.tick !== entry.tick), entry].sort((a, b) => a.tick - b.tick);
    if (name === 'tempo') {
      const bpm = Number(value);
      if (!(bpm >= 20 && bpm <= 400)) {
        wrong();
      } else if (lead) {
        project.tempoMap = change(project.tempoMap, { tick: at, bpm });
      }
    } else if (name === 'time') {
      const [, count, unit] = (/^(\d+)\s*\/\s*(\d+)$/.exec(value) ?? []).map(Number);
      if (!count || count > 32 || !LENGTHS.includes(unit!)) {
        wrong();
      } else if (lead) {
        endBar(here());
        const bar = timeline.bar(here().at);
        const entry = { bar, numerator: count, denominator: unit! };
        project.meterMap = [...project.meterMap.filter((e) => e.bar !== bar), entry].sort((a, b) => a.bar - b.bar);
        timeline = timelineOf(project);
      }
    } else {
      const m = /^([A-G])(#|b)?\s*(m|minor|major)?$/i.exec(value);
      if (!m) {
        wrong();
      } else if (lead) {
        const minor = m[3] === 'm' || /^minor$/i.test(m[3] ?? '');
        project.keyMap = change(project.keyMap, { tick: at, tonic: (pitchClass(m[1]!, m[2]) + 12) % 12, mode: minor ? 'minor' : 'major' });
      }
    }
  }

  /** A line that says something about the song or the part; true when it is one. */
  function setting(name: string, value: string): boolean {
    switch (name) {
      case 'title':
        project.title = value || project.title;
        return true;
      case 'by':
        project.artist = value || undefined;
        return true;
      case 'part':
        // the first line that names a part is about the one already begun
        if (part.name || part.kind || [...part.voices.values()].some((v) => v.beats.length)) {
          parts.push((part = newPart()));
        }
        part.name = value;
        own = '';
        return true;
      case 'sound': {
        const number = Number(value);
        if (Number.isInteger(number) && number >= 1 && number <= 128) {
          part.program = number - 1;
        } else {
          tell('value', value);
        }
        return true;
      }
      case 'tab': {
        const known = STRINGS[value.toLowerCase() || 'guitar'];
        const tuning = known ?? stringsOf(value);
        if (!tuning) {
          tell('value', value);
        } else if (part.kind && part.kind !== 'tab') {
          tell('mixed', value);
        } else {
          part.kind = 'tab';
          part.tuning = tuning;
          part.instrument = known ? value.toLowerCase() || 'guitar' : tuning[0]! < 36 ? 'bass' : 'guitar';
        }
        return true;
      }
      case 'capo':
        if (/^\d+$/.test(value) && Number(value) <= LAST_FRET) {
          part.capo = Number(value);
        } else {
          tell('value', value);
        }
        return true;
      case 'words':
        words(value);
        return true;
      case 'tempo':
      case 'time':
      case 'key':
        set(name, value);
        return true;
      default:
        // the other hand or voice; its music may follow on the line
        own = name === 'first' ? '' : name;
        return false;
    }
  }

  function words(value: string): void {
    const voice = here();
    if (part.kind === 'tab') {
      tell('tabWords', undefined, false);
      return;
    }
    const verse = ++voice.verses;
    const tokens = value.match(/(?:\\-|[^\s-])+-?|-/g) ?? [];
    tokens.slice(0, voice.sung.length).forEach((token, i) => {
      if (!/^[_-]$/.test(token)) {
        const hyphen = /[^\\]-$/.test(token);
        const word = (hyphen ? token.slice(0, -1) : token).replace(/~/g, ' ').replace(/\\-/g, '-');
        part.lyrics.push({ tick: voice.sung[i]!, text: word + (hyphen ? '' : ' '), ...(verse > 1 && { verse }) });
      }
    });
    if (tokens.length > voice.sung.length) {
      tell('manyWords', undefined, false);
    }
  }

  /** One sound at the front of `token`, below 0 where there is no such one; it is told. */
  function sound(token: string): Sound | undefined {
    const one = readSound(token, part.tuning.length);
    if (!one || !HOW.test(one.rest)) {
      return undefined;
    }
    part.kind ??= one.kind;
    const wrong = part.kind === one.kind ? one.wrong : 'mixed';
    if (wrong) {
      tell(wrong, token);
      return { ...one, pitch: -1 };
    }
    return one;
  }

  /** The notes that begin together, as long as `how` says; without any, a rest. */
  function beat(
    voice: Voice,
    notes: { pitch: number; tie: boolean; fret?: TabBeat['notes'][number] }[],
    how: RegExpExecArray,
    token: string,
  ): void {
    const [, value, dots, tuplet, time, signs] = how;
    if (value) {
      if (!LENGTHS.includes(Number(value))) {
        tell('length', token);
        return;
      }
      const count = Number(tuplet || 3);
      voice.length = {
        duration: Number(value),
        dots: dots!.length,
        ...(tuplet !== undefined && count > 0 && { tuplet: [count, Number(time) || timeOf(count)] }),
      };
    }
    const ticks = tabBeatTicks({ ...voice.length, rest: false, notes: [] }, PPQ);
    const [from, until] = [Math.round(voice.at), Math.round(voice.at + ticks)];
    const chord = chords.at(-1);
    voice.beats.push({
      at: from,
      beat: {
        ...voice.length,
        rest: !notes.length,
        notes: notes.flatMap(({ fret, pitch }) => {
          const tied = voice.tied.has(pitch);
          return fret ? [tied ? { ...fret, techniques: [{ type: 'tie' }, ...(fret.techniques ?? [])] } : fret] : [];
        }),
        ...(chord?.tick === from && { chord: chord.chord }),
      },
    });
    const articulation = signs!.includes('*') ? 'staccato' : signs!.includes('_') ? 'legato' : undefined;
    const tied: Voice['tied'] = new Map();
    let sung = false;
    for (const { pitch, tie } of notes) {
      const before = voice.tied.get(pitch);
      const note: Note = before ?? {
        tick: from,
        durationTicks: 0,
        pitch,
        velocity: voice.velocity,
        ...(articulation && { articulation }),
        ...((own === 'right' || own === 'left') && { hand: own }),
      };
      note.durationTicks = until - note.tick;
      if (!before) {
        sung = true;
        part.notes.push(note);
      }
      if (tie || signs!.includes('~')) {
        tied.set(pitch, note);
      }
    }
    if (sung) {
      voice.sung.push(from);
    }
    voice.tied = tied;
    const at = voice.at + ticks;
    // five in the time of four add up to a whole again
    voice.at = Math.abs(at - Math.round(at)) < 0.01 ? Math.round(at) : at;
  }

  function music(tokens: string[]): void {
    const voice = here();
    voice.sung = [];
    voice.verses = 0;
    for (const token of tokens) {
      const change = /^(tempo|time|key)=(.+)$/i.exec(token);
      const loud = token.startsWith('!') ? DYNAMICS.find((d) => d.name === token.slice(1).toLowerCase()) : undefined;
      const inside = /^\(([^()]*)\)(.*)$/.exec(token);
      const how = HOW.exec(inside ? inside[2]! : token.replace(REST, ''));
      if (!token.trim()) {
        continue;
      } else if (token.startsWith('|')) {
        endBar(voice);
      } else if (token.startsWith('"')) {
        if (token.length < 3 || !token.endsWith('"')) {
          tell('quote', token);
        } else {
          chords.push({ tick: Math.round(voice.at), chord: token.slice(1, -1) });
        }
      } else if (change) {
        set(change[1]!.toLowerCase(), change[2]!);
      } else if (loud) {
        voice.velocity = loud.velocity;
      } else if (token === 'R') {
        // silent to the end of the bar
        const [at, bar] = [Math.round(voice.at), timeline.bar(Math.round(voice.at))];
        // behind notes the gap is filled as the time wants it
        if (at === timeline.barStart(bar)) {
          voice.beats.push({ at, beat: { duration: 1, dots: 0, rest: true, notes: [] } });
        }
        voice.at = timeline.barStart(bar + 1);
      } else if (REST.test(token) && how) {
        beat(voice, [], how, token);
      } else if (inside && how) {
        const notes = inside[1]!
          .trim()
          .split(/\s+/)
          .flatMap((word) => {
            const one = sound(word);
            if (!one || !/^~?$/.test(one.rest)) {
              tell(word ? 'word' : 'chord', word || token);
              return [];
            }
            return one.pitch < 0 ? [] : [{ ...one, tie: one.rest === '~' }];
          });
        beat(voice, notes, how, token);
      } else if (token.startsWith('(') || token === ')') {
        tell('chord', token);
      } else {
        const one = sound(token);
        if (one) {
          beat(voice, one.pitch < 0 ? [] : [{ ...one, tie: false }], HOW.exec(one.rest)!, token);
        } else {
          tell(/^h(?![a-z])/i.test(token) ? 'h' : 'word', token);
        }
      }
    }
  }

  for (const raw of text.replace(/\r/g, '').split('\n')) {
    line++;
    const [, word = '', after = ''] = /^\s*([A-Za-z]+)\s*:\s*(.*)$/.exec(raw) ?? [];
    const name = word.toLowerCase();
    const plain = (s: string) => s.replace(/(^|\s)\/\/.*$/, '').trim();
    let rest = plain(raw);
    // `c:8` and `kick:8` are music
    if (word.length > 1 && !(name in DRUM_NAMES) && typedNote(word)?.rest !== '') {
      if (!LINES.includes(name)) {
        tell('setting', word);
        continue;
      }
      if (setting(name, TEXTS.includes(name) ? after.trim() : plain(after))) {
        continue;
      }
      rest = plain(after);
    }
    if (rest) {
      music(rest.match(TOKEN) ?? []);
    }
  }

  const written = parts.filter((p) => [...p.voices.values()].some((v) => v.beats.length));
  if (!written.length && !problems.length) {
    tell('empty');
  }
  if (chords.length) {
    const once = chords.filter((c, i) => chords.findIndex((o) => o.tick === c.tick) === i);
    project.chords = once.sort((a, b) => a.tick - b.tick);
  }
  project.tracks = toTracks(written, project, build);
  return { project, problems };
}

/** For opening a file: throws where the text has a mistake. */
export function readTonScript(text: string, build: Build, source: { importer: string; fileName?: string }): Project {
  const { project, problems } = parseTonScript(text, build, source);
  const wrong = problems.find((p) => p.error);
  if (wrong) {
    throw new Error(`line ${wrong.line}: ${wrong.text.split('.').at(-1)} ${JSON.stringify(wrong.params ?? {})}`);
  }
  return project;
}

/** Plain text that says at least one of the things only TonScript says so, and has no mistake. */
export const isTonScript = (text: string, build: Build) =>
  /^(tempo|time|key|part|tab): *\S/m.test(text) && !parseTonScript(text, build, { importer: '' }).problems.some((p) => p.error);
