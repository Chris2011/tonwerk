import { GM_DRUMS, PPQ, type Project, type ServiceMap } from '@/plugin-api';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type InstrumentTrack = Extract<Project['tracks'][number], { kind: 'instrument' }>;
type NoteClip = InstrumentTrack['clips'][number];
type Note = NoteClip['notes'][number];

/** LMMS counts 192 ticks to a whole note. */
const WHOLE = 192;
const STEP = WHOLE / 16;
const ticks = (lmms: number) => Math.round((lmms * PPQ * 4) / WHOLE);
/** No song is longer than this many bars: a broken length must not make us repeat a beat forever. */
const MAX_BARS = 10_000;

const children = (el: Element | undefined, ...tags: string[]) => [...(el?.children ?? [])].filter((c) => tags.includes(c.tagName));

/** A number of LMMS: an attribute, or – once something in the song turns that knob – an element with a `value`. */
function num(el: Element | undefined, name: string, fallback: number): number {
  const text = el?.getAttribute(name) ?? children(el, name)[0]?.getAttribute('value') ?? '';
  const value = Number.parseFloat(text);
  return Number.isFinite(value) ? value : fallback;
}

/** Drum samples by their name → General MIDI drum. The first that fits wins. */
const DRUMS: [RegExp, number][] = [
  [/kick|bass_?drum/, 36],
  [/(^|[^a-z])rim|side_?stick/, 37],
  [/snare/, 38],
  [/clap/, 39],
  [/hat.*open|open.*hat/, 46],
  [/hat/, 42],
  [/crash|cymbal/, 49],
  [/(^|[^a-z])ride/, 51],
  [/(^|[^a-z])tom/, 45],
  [/shaker/, 70],
  [/tambourine/, 54],
  [/cowbell/, 56],
];

/** What a sound is called → the General MIDI program closest to it. */
const NAMED: [RegExp, number][] = [
  [/lead/, 81],
  [/bass/, 38],
  [/string|violin/, 48],
  [/pad|ambient/, 88],
  [/piano/, 0],
  [/organ/, 16],
  [/guitar/, 25],
  [/choir|voice/, 52],
  [/brass|trumpet/, 61],
  [/flute/, 73],
  [/bell/, 14],
];

/** LMMS's instruments that say what they sound like; every other synth is a synth lead, a sample player a piano. */
const PROGRAMS: Record<string, number> = { organic: 16, lb302: 38, malletsstk: 11, audiofileprocessor: 0, patman: 0 };
const SYNTH_LEAD = 81;

interface Sound {
  ref: InstrumentTrack['instrument'];
  /** The MIDI note of an LMMS key. */
  pitch: (key: number) => number;
  /** A noise or a recorded beat: no instrument here comes near, so its track opens muted instead of as a piano. */
  noise?: boolean;
}

/** The sound of a track: a drum, or the General MIDI program nearest to its instrument. */
function soundOf(track: Element, masterPitch: number, newer: boolean): Sound {
  const settings = children(track, 'instrumenttrack')[0];
  const instrument = children(settings, 'instrument')[0];
  const plugin = instrument?.getAttribute('name') ?? '';
  const own = instrument?.children[0];
  const src = (own?.getAttribute('src') ?? '').toLowerCase();
  const name = (track.getAttribute('name') ?? '').toLowerCase();
  const sample = plugin === 'audiofileprocessor';
  const file = src.split(/[/\\]/).pop() ?? '';
  const drum =
    plugin === 'kicker'
      ? 36
      : sample
        ? (DRUMS.find(([r]) => r.test(file)) ?? (/(^|[/\\])drums[/\\]/.test(src) ? DRUMS.find(([r]) => r.test(name)) : undefined))?.[1]
        : undefined;
  if (drum !== undefined) {
    return { ref: { instrumentId: GM_DRUMS }, pitch: () => drum };
  }

  // a synth plays 440 Hz (MIDI 69) at its base note; a sample's base note is the note it was recorded at, so there the
  // key itself counts – LMMS before 1.3 numbers them an octave lower than MIDI
  const base = num(settings, 'basenote', newer ? 69 : 57);
  const shift = sample || plugin === 'patman' ? (newer ? 0 : 12) : 69 - base;
  const up = num(settings, 'usemasterpitch', 1) ? masterPitch : 0;
  const pitch = (key: number) => {
    const note = Math.round(key + shift + up);
    // out of MIDI's range: the same note in the nearest octave that has one
    return note < 0 ? ((note % 12) + 12) % 12 : note > 127 ? 116 + ((note - 116) % 12) : note;
  };
  if (plugin === 'sf2player') {
    return num(own, 'bank', 0) === 128
      ? { ref: { instrumentId: GM_DRUMS }, pitch }
      : { ref: { gmProgram: Math.min(127, Math.max(0, num(own, 'patch', 0))) }, pitch };
  }
  const named = NAMED.find(([r]) => r.test(src) || r.test(name));
  const noise = sample && /(^|[/\\])(effects|beats)[/\\]/.test(src);
  return { noise, ref: { gmProgram: named?.[1] ?? PROGRAMS[plugin] ?? SYNTH_LEAD }, pitch };
}

/** Percent (100 = as it is) → dB. */
const decibels = (percent: number) => (percent > 0 ? Math.max(-60, Math.round(200 * Math.log10(percent / 100)) / 10) : -60);

const patternsOf = (track: Element) => children(track, 'pattern', 'midiclip').filter((p) => !num(p, 'muted', 0));

/** The length of a pattern (LMMS ticks); one that was never touched holds only its number of steps. */
const lengthOf = (pattern: Element) => num(pattern, 'len', num(pattern, 'steps', 16) * STEP);

/** The notes of a pattern, in LMMS ticks. A step of the beat editor has no length of its own: a sixteenth. */
function notesOf(pattern: Element, sound: Sound): Note[] {
  return children(pattern, 'note').map((n) => {
    const length = num(n, 'len', 0);
    return {
      tick: num(n, 'pos', 0),
      durationTicks: length > 0 ? length : STEP,
      pitch: sound.pitch(num(n, 'key', 57)),
      velocity: Math.min(127, Math.max(1, Math.round(num(n, 'vol', 100)))),
    };
  });
}

/** A clip of ours from notes in LMMS ticks: what lies outside is left out, what sounds past the end is cut. */
function clipOf(name: string | null, start: number, length: number, notes: Note[]): NoteClip {
  return {
    id: crypto.randomUUID(),
    ...(name ? { name } : {}),
    startTick: ticks(start),
    lengthTicks: ticks(length),
    notes: notes
      .filter((n) => n.tick >= 0 && n.tick < length)
      .sort((a, b) => a.tick - b.tick || a.pitch - b.pitch)
      .map((n) => ({
        ...n,
        tick: ticks(n.tick),
        durationTicks: Math.max(1, ticks(Math.min(n.durationTicks, length - n.tick))),
      })),
  };
}

/** The XML of a project: as it is (`.mmp`), or packed by Qt (`.mmpz`) – its size in four bytes, then zlib. */
async function xmlOf(data: ArrayBuffer): Promise<string> {
  // zlib's first byte after the size; plain XML has text there
  if (new Uint8Array(data)[4] !== 0x78) {
    return new TextDecoder().decode(data);
  }
  return new Response(new Blob([data.slice(4)]).stream().pipeThrough(new DecompressionStream('deflate'))).text();
}

/**
 * An LMMS project (`.mmp`, `.mmpz`) → a Tonwerk `Project`, with a reader of our own: every instrument track with its
 * patterns as clips, the tracks of the beat editor with a clip wherever a beat is placed in the song (repeated to its
 * length), tempo, meter, volume, pan, mute and solo. Sounds become the nearest General MIDI ones, drum samples drums.
 * shortcut: sample tracks, automation (also of the tempo), effects, arpeggios and stacked chords are not read; the
 * sounds are guessed by name – read more of them once the studio can play LMMS's samples or synths.
 */
export async function readLmms(data: ArrayBuffer, build: Build, source: { importer: string; fileName?: string }): Promise<Project> {
  const doc = new DOMParser().parseFromString(await xmlOf(data), 'application/xml');
  const root = doc.documentElement;
  // LMMS up to 0.4 called itself a multimedia project
  if (!root || !['lmms-project', 'multimedia-project'].includes(root.tagName)) {
    throw new Error('not an LMMS project');
  }
  const head = children(root, 'head')[0];
  const container = children(children(root, 'song')[0], 'trackcontainer')[0];
  if (!container) {
    throw new Error('an LMMS file without a song (a preset, perhaps)');
  }
  const newer = root.getElementsByTagName('midiclip').length > 0; // LMMS 1.3
  const masterPitch = num(head, 'masterpitch', 0);
  const numerator = num(head, 'timesig_numerator', 4);
  const denominator = num(head, 'timesig_denominator', 4);
  const bar = (WHOLE * numerator) / denominator;

  const project = build.newProject(source.fileName?.replace(/\.[^.]+$/, '') || 'Song');
  project.meta.source = { importer: source.importer, fileName: source.fileName };
  project.tempoMap = [{ tick: 0, bpm: num(head, 'bpm', 140) }];
  project.meterMap = [{ bar: 0, numerator, denominator }];
  project.masterDb = decibels(num(head, 'mastervol', 100));

  const add = (track: Element, clipsOf: (sound: Sound) => NoteClip[]) => {
    const sound = soundOf(track, masterPitch, newer);
    const clips = clipsOf(sound).filter((c) => c.notes.length);
    if (!clips.length) {
      return;
    }
    const settings = children(track, 'instrumenttrack')[0];
    const name = track.getAttribute('name') ?? '';
    const made = build.newTrack('instrument', name, project.tracks.length) as InstrumentTrack;
    project.tracks.push({
      ...made,
      name: name || made.name,
      mute: !!num(track, 'muted', 0) || !!sound.noise,
      solo: !!num(track, 'solo', 0),
      volumeDb: decibels(num(settings, 'vol', 100)),
      pan: Math.min(1, Math.max(-1, num(settings, 'pan', 0) / 100)),
      instrument: sound.ref,
      clips: clips.sort((a, b) => a.startTick - b.startTick),
    });
  };

  const tracks = children(container, 'track');
  const beatTracks = tracks.filter((t) => t.getAttribute('type') === '1');
  // the first beat track holds the instruments of all of them; the pattern of beat n lies at bar n there
  const beatTools = beatTracks.flatMap((t) => children(children(children(t, 'bbtrack', 'patterntrack')[0], 'trackcontainer')[0], 'track'));
  const inBeat = (tool: Element, beat: number) => patternsOf(tool).filter((p) => Math.round(num(p, 'pos', 0) / WHOLE) === beat);

  for (const tool of beatTools) {
    add(tool, (sound) =>
      beatTracks.flatMap((beatTrack, beat) => {
        const notes = inBeat(tool, beat).flatMap((p) => notesOf(p, sound));
        if (!notes.length || num(beatTrack, 'muted', 0)) {
          return [];
        }
        // all instruments of a beat start over together, after the longest of them
        const longest = Math.max(...beatTools.flatMap((t) => inBeat(t, beat).map(lengthOf)));
        const loop = Math.max(1, Math.ceil(longest / bar)) * bar;
        return children(beatTrack, 'bbtco', 'patternclip')
          .filter((c) => !num(c, 'muted', 0))
          .map((c) => {
            const length = Math.min(num(c, 'len', loop), MAX_BARS * bar);
            const rounds = Array.from({ length: Math.ceil(length / loop) }, (_, i) => i * loop);
            const played = rounds.flatMap((at) => notes.filter((n) => n.tick < loop).map((n) => ({ ...n, tick: n.tick + at })));
            return clipOf(beatTrack.getAttribute('name'), num(c, 'pos', 0), length, played);
          });
      }),
    );
  }
  for (const track of tracks.filter((t) => t.getAttribute('type') === '0')) {
    add(track, (sound) => patternsOf(track).map((p) => clipOf(p.getAttribute('name'), num(p, 'pos', 0), lengthOf(p), notesOf(p, sound))));
  }
  return project;
}
