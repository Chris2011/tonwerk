import { AppError, repeatChords, textToChords, timelineOf, type PluginContext, type ServiceMap, type Timeline } from '@/plugin-api';
import { PLAYER_IDS, STYLES, type PlayerId, type StyleId } from './band';
import { howOf } from './clips';

/** A whole song as it is asked for: short, so that a small language model writes it soon. */
export interface SongAsked {
  title?: string;
  style?: StyleId;
  tempo?: number;
  key?: string;
  /** A line for each part: `Verse (8, drums, bass): G | D | Em | C D`. */
  parts: string;
}
type ChordEvent = ReturnType<typeof textToChords>[number];
const MOST_PARTS = 30;
const MOST_BARS = 64;

export const SONG_PARAMS = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    style: { type: 'string', enum: Object.keys(STYLES) },
    tempo: { type: 'number', minimum: 20, maximum: 400, description: 'Default: that of the style' },
    key: { type: 'string', description: '`G`, `Em`; default: the first chord' },
    parts: {
      type: 'string',
      description:
        'A line for each part, in the order they are played: `Verse (8): G | D | Em | C D` – its name, how many bars, a chord for each bar, which are repeated to fill them. A part that comes back is its name alone: `Verse`. In the brackets also who plays (`drums`, `bass`, `keys`; default: all) and `soft`, `loud`, `plain`, `busy`: `Intro (4, keys, soft): G | C`.',
    },
  },
  required: ['parts'],
} as const;

/** Words in the brackets for how a part is played. */
const HOW: Record<string, { loud?: number; busy?: number }> = {
  soft: { loud: 0.3 },
  loud: { loud: 0.9 },
  plain: { busy: 0.2 },
  busy: { busy: 0.85 },
};
/** How a part is played when nothing is said: a chorus louder, what leads in and out quieter. */
const usual = (name: string) =>
  /chorus|refrain|hook/i.test(name)
    ? { loud: 0.85, busy: 0.7 }
    : /intro|outro|bridge/i.test(name)
      ? { loud: 0.4, busy: 0.3 }
      : { loud: 0.55, busy: 0.5 };

const wrong = (message: string, text: string) => new AppError('session-players.song', message, { text });
const within = (value: unknown, least: number, most: number) => Number(value) >= least && Number(value) <= most;

interface SongPart {
  name: string;
  bars: number;
  players: readonly PlayerId[];
  loud: number;
  busy: number;
  chords: ChordEvent[];
}

/** The song that was asked for, checked, its chords as they lie in each part. Throws what is wrong with it, in words. */
export function readSong(asked: SongAsked, timeline: Timeline, { parseKey, keyTonic }: ServiceMap['theory']) {
  const { style = 'pop', tempo } = asked ?? {};
  if (!Object.hasOwn(STYLES, style)) {
    throw new AppError('session-players.unknown', `A style: ${Object.keys(STYLES).join(', ')}`);
  }
  if (tempo !== undefined && !within(tempo, 20, 400)) {
    throw wrong('The tempo is between 20 and 400', `${tempo}`);
  }
  const lines = String(asked?.parts ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length || lines.length > MOST_PARTS) {
    throw wrong(`A song has 1 to ${MOST_PARTS} parts, a line each`, 'parts');
  }
  const parts: SongPart[] = [];
  for (const line of lines) {
    const [, name = '', , words = '', given = ''] = /^([^(:|]+?)\s*(\(([^)]*)\))?\s*(?::(.*))?$/.exec(line) ?? [];
    const before = parts.find((p) => p.name.toLowerCase() === name.toLowerCase());
    // "G - D - Em" and "G, D, Em" are a bar each too
    const text = given.includes('|')
      ? given
      : given
          .replace(/\s[-–]\s|,/g, ' ')
          .trim()
          .split(/\s+/)
          .join(' | ');
    const written = text.split('|').filter((bar) => bar.trim()).length;
    if (!name || (!written && !before)) {
      throw wrong('A part is a line such as "Verse (8): G | D | Em | C"', line);
    }
    const part = { ...(before ?? { players: PLAYER_IDS, ...usual(name) }), name, bars: written || before!.bars };
    const players: PlayerId[] = [];
    for (const word of words
      .toLowerCase()
      .split(/[\s,]+/)
      .filter((w) => w && !/^bars?$/.test(w))) {
      if (/^\d+$/.test(word) && within(word, 1, MOST_BARS)) {
        part.bars = Number(word);
      } else if (Object.hasOwn(HOW, word)) {
        Object.assign(part, HOW[word]);
      } else if (PLAYER_IDS.includes(word as PlayerId)) {
        players.push(word as PlayerId);
      } else {
        throw wrong(`In brackets: 1 to ${MOST_BARS} bars, ${[...PLAYER_IDS, ...Object.keys(HOW)].join(', ')}`, word);
      }
    }
    if (players.length) {
      part.players = players;
    }
    // shortcut: the bars of a part are as long as the first of the song, until songs with other meters are written
    const { barStart } = timeline;
    const end = barStart(part.bars);
    const chords = written
      ? repeatChords(textToChords(text, timeline), barStart(written), end)
      : repeatChords(before!.chords, barStart(before!.bars), end);
    parts.push({ ...part, chords });
  }
  const first = parts.flatMap((p) => p.chords).find((c) => c.chord)?.chord ?? 'C';
  const [, tonic, minor] = /^([A-G][#♯b♭]?)\s*(m(?!aj)|-?\s*moll)?/i.exec(String(asked.key ?? first).trim()) ?? [];
  const key = parseKey(`${tonic?.[0]!.toUpperCase() ?? 'C'}${tonic?.slice(1) ?? ''}${minor ? 'm' : ''}`)!;
  return { title: asked.title?.trim(), bpm: tempo ?? STYLES[style].bpm, style, key: { tonic: keyTonic(key), mode: key.mode }, parts };
}

/** The open song may be written anew: it is empty, or the band's and nobody put in or changed a note. */
export function isOurs({ tracks }: ReturnType<PluginContext['project']['get']>): boolean {
  const recorded = tracks.some((t) => t.kind === 'audio' && t.clips.length);
  const clips = tracks.flatMap((t) => (t.kind === 'instrument' ? t.clips : []));
  return !recorded && (!clips.length || (clips.every((c) => c.made) && clips.some(howOf)));
}

/** Writes the song in place of what the band has; returns the players left out somewhere, as notes of others are in the way. */
export async function writeSong(
  ctx: PluginContext,
  song: ReturnType<typeof readSong>,
  run: <R>(id: string, params: unknown) => Promise<R>,
): Promise<PlayerId[]> {
  const { barStart } = timelineOf(ctx.project.get());
  const anew = !!song.title && song.title !== ctx.project.get().title;
  await run('session-players.rest', {});
  for (const { id } of [...ctx.project.get().sections]) {
    await run('section.remove', { id });
  }
  const starts = song.parts.map((_, i) => song.parts.slice(0, i).reduce((sum, p) => sum + p.bars, 0));
  const chords = song.parts.flatMap((p, i) => p.chords.map((c) => ({ ...c, tick: c.tick + barStart(starts[i]!) })));
  await run('chord.write', { chords });
  await run('project.setKey', song.key);
  if (song.title) {
    await run('project.rename', { title: song.title });
  }
  const skipped = new Set<PlayerId>();
  for (const [i, { name, bars, players, loud, busy }] of song.parts.entries()) {
    await run('section.add', { name, startBar: starts[i], endBar: starts[i]! + bars });
    const stretch = { startTick: barStart(starts[i]!), endTick: barStart(starts[i]! + bars) };
    const left = await run<PlayerId[]>('session-players.play', { ...stretch, players, style: song.style, loud, busy });
    left.forEach((id) => skipped.add(id));
  }
  // last: the band sets a tempo of its own in a song without tracks
  await run('project.setTempo', { bpm: song.bpm });
  // a tune for words goes along with the change, but not into another song
  if (ctx.commands.list().some((c) => c.id === 'songwriting.follow')) {
    await run('songwriting.follow', { remove: anew });
  }
  return [...skipped];
}
