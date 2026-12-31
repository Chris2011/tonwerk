/**
 * Scripts with settings: choose, set, hear. The settings stand as constants on top of the script, so what the simple page
 * runs is what can be read and changed as text. The texts are `scripting.ideas.<id>`, those of the settings
 * `scripting.set.<setting>`.
 */
export interface Generator {
  icon: string;
  /** What can be set, and its choices. */
  settings: Record<string, readonly (string | number)[]>;
  /** Where the first choice is not the usual one. */
  usual?: Record<string, string | number>;
  /** Asked for in simple mode too; the others wait for pro mode. */
  simple: readonly string[];
  body: string;
}

/** Instruments for a tune. */
const TUNE = ['piano', 'flute', 'guitar', 'synth', 'strings', 'trumpet', 'organ'] as const;
/** `song`: as many as the song has. */
export const BARS = [4, 8, 16, 32] as const;

export const GENERATORS = {
  chords: {
    icon: '🎹',
    settings: { each: [1, 2], sound: ['piano', 'strings', 'organ', 'guitar', 'synth'], bars: BARS },
    usual: { bars: 8 },
    simple: ['each'],
    body: `// which chords go well after which, by their place in the key
const next = { 1: [4, 5, 6, 2, 3], 2: [5, 5, 4], 3: [6, 4], 4: [1, 5, 5, 2], 5: [1, 1, 6], 6: [4, 2, 5] }
const length = each * tw.song.beatsPerBar
const count = Math.max(1, Math.ceil(bars / each))
const chords = []
let step = 1
for (let i = 0; i < count; i++) {
  // the last one leads back to the first
  if (i > 0) step = i === count - 1 ? tw.pick([4, 5]) : tw.pick(next[step])
  chords.push({ start: i * length, length, ...tw.chordOf(key, step) })
}
tw.key(key)
tw.writeChords(chords)

const track = tw.addTrack(name, sound)
for (const chord of chords) track.add({ start: chord.start, length, note: chord.notes, velocity: 80 })
tw.play()
`,
  },
  melody: {
    icon: '🎵',
    settings: { mood: ['calm', 'lively'], sound: TUNE, bars: BARS },
    usual: { bars: 8 },
    simple: ['mood', 'sound'],
    body: `// how long the notes are, a group at a time
const groups = mood === 'calm' ? [[2], [1, 1], [1.5, 0.5], [3, 1]] : [[1], [0.5, 0.5], [0.5, 1, 0.5], [1, 0.5, 0.5]]
const scale = tw.scale(key).filter((note) => note >= 60 && note <= 81)
const track = tw.addTrack(name, sound)

let at = Math.floor(scale.length / 2)
for (const chord of tw.chords(key, bars)) {
  const end = chord.start + chord.length
  let start = chord.start
  while (start < end) {
    for (let length of tw.pick(groups)) {
      if (start >= end) break
      length = Math.min(length, end - start)
      // most of the time to the note next door, seldom further
      at += tw.pick([-1, -1, 1, 1, 0, 2, -2])
      at = Math.min(scale.length - 1, Math.max(0, at))
      let note = scale[at]
      if (start === chord.start) {
        // where the chord changes, a note of the chord
        note = nearest(chord.notes, note)
        at = scale.indexOf(nearest(scale, note))
      }
      if (start === chord.start || Math.random() < 0.9) track.add({ start, length, note })
      start += length
    }
  }
}
tw.play()

// the one of these that lies closest, in any octave
function nearest(notes, to) {
  const all = notes.flatMap((n) => [n - 12, n, n + 12]).filter((n) => n >= 60 && n <= 81)
  return all.sort((a, b) => Math.abs(a - to) - Math.abs(b - to))[0]
}
`,
  },
  arpeggio: {
    icon: '🪜',
    settings: {
      order: ['up', 'down', 'both', 'chance'],
      speed: [1, 2, 3, 4],
      sound: ['piano', 'guitar', 'synth', 'flute', 'strings', 'organ'],
      bars: BARS,
    },
    usual: { speed: 2, bars: 8 },
    simple: ['order', 'speed'],
    body: `const track = tw.addTrack(name, sound)
for (const chord of tw.chords(key, bars)) {
  const up = [...chord.notes, chord.notes[0] + 12]
  const down = [...up].reverse()
  const notes = order === 'down' ? down : order === 'both' ? [...up, ...down.slice(1, -1)] : up
  for (let i = 0; i < Math.round(chord.length * speed); i++) {
    const note = order === 'chance' ? tw.pick(up) : notes[i % notes.length]
    track.add({ start: chord.start + i / speed, length: 1 / speed, note, velocity: i % speed === 0 ? 100 : 80 })
  }
}
tw.play()
`,
  },
  beat: {
    icon: '🥁',
    settings: { busy: ['little', 'medium', 'much'], bars: BARS },
    usual: { busy: 'medium', bars: 8 },
    simple: ['busy'],
    body: `const chance = { little: 0.15, medium: 0.35, much: 0.6 }[busy]
const beats = tw.song.beatsPerBar
const track = tw.addTrack(name, 'drums')

// one bar by chance: the big drum on the first beat, the small one on every other
function bar() {
  const hits = [{ start: 0, note: 'kick' }]
  for (let half = 0; half < beats * 2; half++) {
    const beat = half / 2
    hits.push({ start: beat, note: Math.random() < chance / 4 ? 'open' : 'hihat', velocity: half % 2 ? 60 : 85 })
    if (beat % 2 === 1) hits.push({ start: beat, note: 'snare' })
    else if (half > 0 && Math.random() < chance) hits.push({ start: beat, note: 'kick', velocity: 90 })
    if (Math.random() < chance / 2) hits.push({ start: beat + 0.25, note: 'snare', velocity: 35 })
  }
  return hits
}

const usual = bar()
const other = bar()
for (let i = 0; i < bars; i++) {
  // every fourth bar is another one
  const hits = i % 4 === 3 ? other : usual
  track.add(hits.map((hit) => ({ ...hit, start: hit.start + i * beats, length: 0.25 })))
}
tw.play()
`,
  },
  scale: {
    icon: '🏋️',
    settings: { octaves: [1, 2], speed: [1, 2, 3, 4], times: [1, 2, 4], sound: TUNE },
    usual: { times: 2 },
    simple: ['octaves', 'speed'],
    body: `// up and down again, from the lowest key note above the middle C
const notes = tw.scale(key)
const first = notes.indexOf(tw.chordOf(key, 1).notes[0])
const up = notes.slice(first, first + octaves * 7 + 1)
const round = [...up, ...up.slice(1, -1).reverse()]
const track = tw.addTrack(name, sound)

const count = times * round.length
for (let i = 0; i < count; i++) {
  track.add({ start: i / speed, length: 1 / speed, note: round[i % round.length] })
}
// and home
track.add({ start: count / speed, length: 2, note: up[0] })
tw.play()
`,
  },
} as const satisfies Record<string, Generator>;
export type GeneratorId = keyof typeof GENERATORS;

/** What was chosen; `bars` may be `song`. */
export type Values = Record<string, string | number>;

/** Everything as it usually is. */
export function usual(id: GeneratorId): Values {
  const { settings, usual: other }: Generator = GENERATORS[id];
  return { ...Object.fromEntries(Object.entries(settings).map(([setting, choices]) => [setting, choices[0]!])), ...other };
}

/** The script of a generator with its settings on top. `name`: of the track, in the language of the app. */
export function scriptOf(id: GeneratorId, name: string, key: string, values: Values): string {
  const { body, settings } = GENERATORS[id];
  const told: Record<string, string | number> = {
    name,
    ...(body.includes('key') && { key }),
    ...Object.fromEntries(Object.keys(settings).map((setting) => [setting, values[setting]!])),
  };
  const lines = Object.entries(told).map(
    ([what, value]) => `const ${what} = ${what === 'bars' && value === 'song' ? 'tw.song.bars' : JSON.stringify(value)}`,
  );
  return `${lines.join('\n')}\n\n${body}`;
}

const NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
/** A key as scripts write it: `Am`, `Eb`. */
export const keyName = (tonic: number, mode: 'major' | 'minor') => `${NOTES[tonic]}${mode === 'minor' ? 'm' : ''}`;
