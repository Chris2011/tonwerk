import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import { partsOf, timelineOf, type Part, type PluginContext } from '@/plugin-api';
import { sessionPlayersPlugin } from '@/plugins/builtin/session-players';
import { songwritingPlugin } from '@/plugins/builtin/songwriting';
import { findChords, findKey, type SongKey } from '@/plugins/builtin/songwriting/harmony';
import { placeWords } from '@/plugins/builtin/songwriting/places';
import { stanzas, syllables } from '@/plugins/builtin/songwriting/syllables';
import { singPlace, VOICES } from '@/plugins/builtin/songwriting/tune';
import { registerChordCommands } from '@/project/chordCommands';
import { registerClipCommands } from '@/project/clipCommands';
import { registerProjectCommands } from '@/project/projectCommands';
import { createProjectRepo } from '@/project/projectRepo';
import { createProjectSession } from '@/project/projectSession';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { registerSectionCommands } from '@/project/sectionCommands';
import { registerTimeCommands } from '@/project/timeCommands';
import { TonwerkDb } from '@/shared/storage/db';
import { theory } from '@/theory/startTheory';

const Q = 960 as const;
const BAR = 4 * Q;
/** "c4 d4 e2" in quarters: a pitch and its length. */
const tuneOf = (text: string) => {
  let tick = 0;
  return text.split(' ').map((word) => {
    const [pitch, quarters = 1] = word.split(':').map(Number);
    const note = { tick, durationTicks: quarters * Q, pitch: pitch!, velocity: 90 };
    tick += quarters * Q;
    return note;
  });
};
// Ode to Joy, and Greensleeves' kind of minor tune
const ODE = tuneOf('64 64 65 67 67 65 64 62 60 60 62 64 64:1.5 62:0.5 62:2 64 64 65 67 67 65 64 62 60 60 62 64 62:1.5 60:0.5 60:2');
const MINOR = tuneOf('69 71 72 74 76:2 76 74 72 71 69 68 69:4');
const bars = (n: number) => Array.from({ length: n }, (_, i) => ({ start: i * BAR, end: (i + 1) * BAR }));

describe('chords for a tune', () => {
  it('finds the key, in any key', () => {
    expect(findKey(ODE)).toEqual({ tonic: 0, mode: 'major' });
    expect(findKey(ODE.map((n) => ({ ...n, pitch: n.pitch + 7 })))).toEqual({ tonic: 7, mode: 'major' });
    expect(findKey(MINOR)).toEqual({ tonic: 9, mode: 'minor' });
  });

  it('finds chords that hold its notes, begin at home and end there', () => {
    const key: SongKey = { tonic: 0, mode: 'major' };
    const found = findChords(ODE, bars(8), key, theory);
    expect([found[0], found.at(-1)]).toEqual(['C', 'C']);
    // the fourth bar rests on D
    expect(['G', 'Dm']).toContain(found[3]);
    const other = findChords(ODE, bars(8), key, theory, { not: found });
    expect(other.at(-1)).toBe('C');
    expect(other.filter((c, i) => c !== found[i]).length).toBeGreaterThan(2);
    expect(findChords(ODE, bars(8), key, theory, { colour: 'sevenths' }).join(' ')).toMatch(/maj7.*G7|G7.*maj7/);
  });

  it('takes the major chord on the fifth in minor, where its leading note is sung', () => {
    const found = findChords(MINOR, bars(4), { tonic: 9, mode: 'minor' }, theory);
    expect([found[0], found.at(-1)]).toEqual(['Am', 'Am']);
    const lead = tuneOf('69:4 68:2 71:2 69:4');
    expect(findChords(lead, bars(3), { tonic: 9, mode: 'minor' }, theory)).toEqual(['Am', 'E', 'Am']);
  });
});

describe('words', () => {
  const cut = (line: string, english = false) =>
    syllables(line, english)
      .map((s) => s.text + (s.more ? '-' : ' '))
      .join('')
      .trim();
  const strong = (line: string, english = false) =>
    syllables(line, english)
      .filter((s) => s.strong)
      .map((s) => s.text);

  it.each([
    ['Regen fällt auf unsre Stadt', 'Re-gen fällt auf uns-re Stadt'],
    ['Sonnenschein, Himmel und Straße', 'Son-nen-schein, Him-mel und Stra-ße'],
    ['schlafen, lachen, Zucker, Treue', 'schla-fen, la-chen, Zu-cker, Treu-e'],
    ['Familie E-le-fant', 'Fa-mi-lie E-le-fant'],
  ])('German: %s', (line, expected) => expect(cut(line)).toBe(expected));

  it.each([
    ['I love the little times we loved', 'I love the lit-tle times we loved'],
    ['something lonely in the morning', 'some-thing lone-ly in the mor-ning'],
    ['you wanted wishes, yes, tomorrow', 'you wan-ted wi-shes, yes, to-mor-row'],
    ['a quiet station in the blue', 'a qui-et sta-tion in the blue'],
  ])('English: %s', (line, expected) => expect(cut(line, true)).toBe(expected));

  it('knows what is leaned on', () => {
    expect(strong('ich geh allein im Regen und vergesse')).toEqual(['geh', 'al', 'Re', 'ges']);
    expect(strong('and I begin to sing again', true)).toEqual(['gin', 'sing', 'gain']);
  });

  it('reads verses and their names', () => {
    expect(stanzas('eins\nzwei\n\n[Refrain]\n\ndrei\nVers 2:\nvier\n---')).toEqual([
      { lines: ['eins', 'zwei'] },
      { name: 'Refrain', lines: ['drei'] },
      { name: 'Vers 2', lines: ['vier'] },
    ]);
  });
});

const WORDS = 'Regen fällt auf unsre Stadt\nund ich geh allein nach Haus\n\nSing mit mir, sing mit mir\nbis der Morgen kommt';
describe('a tune for words', () => {
  const project = { ppq: Q, tempoMap: [], meterMap: [{ bar: 0, numerator: 4, denominator: 4 }], sections: [] };
  const timeline = timelineOf(project);
  const part = (name: string, from: number, to: number): Part => ({ name, startTick: from * BAR, endTick: to * BAR, bars: [from, to] });

  it('puts them one after the other, or into the parts of their name', () => {
    const alone = placeWords(WORDS, [], timeline, 'calm');
    expect(alone.places.map((p) => [p.startBar, p.endBar, p.lines.length])).toEqual([
      [0, 4, 2],
      [4, 8, 2],
    ]);
    const parts = [part('Intro', 0, 4), part('Verse', 4, 12), part('Chorus', 12, 16), part('Verse', 16, 24), part('Chorus', 24, 28)];
    const { places, left } = placeWords(`${WORDS}\n\nNoch ein Vers\n\n[Solo 9]\nlalala`, parts, timeline, 'calm');
    const sungIn = places.map((p) => `${p.startBar} ${p.lines[0]!.sung[0]!.text}`);
    expect(sungIn).toEqual(['4 Re', '12 Sing', '16 Noch', '24 Sing']);
    expect(places[0]!.lines.map((l) => l.startBar)).toEqual([4, 8]);
    expect(left).toEqual(['lalala']);
    // more lines than bars
    expect(placeWords('eins\nzwei\ndrei', [part('A', 0, 2)], timeline, 'calm').left).toEqual(['drei']);
    // names the song does not know
    expect(placeWords('[Strophe]\neins', [part('A', 0, 2)], timeline, 'calm').places).toHaveLength(1);
  });

  const singing = (take: number, key: SongKey = { tonic: 0, mode: 'major' }, symbols = ['C', 'G', 'Am', 'F']) => ({
    timeline,
    key,
    mood: 'calm' as const,
    voice: 'middle' as const,
    take,
    chordAt: (tick: number) => symbols[Math.floor(tick / BAR) % symbols.length]!,
  });

  it.each([0, 1, 2, 3, 4])('can be sung: a note a syllable, in the key, on the beats, small steps (take %i)', (take) => {
    for (const place of placeWords(WORDS, [], timeline, 'calm').places) {
      const { notes, words } = singPlace(place, singing(take), theory);
      const all = place.lines.flatMap((l) => l.sung);
      expect(words.map((w) => w.tick)).toEqual(notes.map((n) => n.tick));
      expect(words.map((w) => w.text.trim())).toEqual(all.map((s) => s.text));
      expect(words.filter((w) => w.line)).toHaveLength(2);
      const [low, high] = VOICES.middle;
      expect(notes.every((n) => n.pitch >= low && n.pitch <= high && [0, 2, 4, 5, 7, 9, 11].includes(n.pitch % 12))).toBe(true);
      // one after the other, inside the part
      notes.slice(1).forEach((n, i) => expect(n.tick).toBeGreaterThanOrEqual(notes[i]!.tick + notes[i]!.durationTicks));
      expect(notes.at(-1)!.tick + notes.at(-1)!.durationTicks).toBeLessThanOrEqual(place.endBar * BAR);
      const leaps = notes.slice(1).map((n, i) => Math.abs(n.pitch - notes[i]!.pitch));
      expect(Math.max(...leaps)).toBeLessThanOrEqual(9);
      expect(leaps.reduce((a, b) => a + b, 0) / leaps.length).toBeLessThan(4);
      const strong = notes.filter((_, i) => all[i]!.strong);
      expect(strong.filter((n) => n.tick % Q === 0).length / strong.length).toBeGreaterThan(0.7);
    }
  });

  it('takes the leading note of the chord, fits many syllables, and is the same again', () => {
    const minor = singing(0, { tonic: 9, mode: 'minor' }, ['E']);
    const long = 'eine ganz besonders lange Zeile hat so viele Silben dass sie kaum in einen Takt passt';
    const [place] = placeWords(`${WORDS}\n${long}`, [part('A', 0, 4)], timeline, 'lively').places;
    const sung = singPlace(place!, minor, theory);
    expect(sung.notes.some((n) => n.pitch % 12 === 7)).toBe(false);
    expect(sung).toEqual(singPlace(place!, minor, theory));
    expect(sung).not.toEqual(singPlace(place!, { ...minor, take: 1 }, theory));
  });
});

describe('in the song', () => {
  let name = 0;
  beforeEach(() => setActivePinia(createPinia()));
  function setup() {
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
    const last = { get: async () => undefined, set: async () => {} };
    const repo = createProjectRepo(new TonwerkDb(`songwriting-${name++}`));
    const info = async () => ({ sampleRate: 48_000, frames: 1 });
    registerProjectCommands(
      commands,
      store,
      history,
      createProjectSession(store, history, repo, last, async () => () => {}),
    );
    registerClipCommands(commands, store, info);
    registerSectionCommands(commands, store);
    registerTimeCommands(commands, store, info);
    registerChordCommands(commands, store);
    const nothing = () => undefined;
    const services: Record<string, unknown> = { theory, audio: { store: { info } } };
    const ctx = {
      commands,
      project: { get: () => store.project },
      i18n: { t: (key: string) => key.split('.').at(-1)!, registerMessages: nothing },
      ui: { registerRoute: nothing, toast: nothing },
      glossary: { registerTerm: nothing },
      services: { get: (id: string) => services[id] },
    } as unknown as PluginContext;
    void sessionPlayersPlugin.activate(ctx);
    void songwritingPlugin.activate(ctx);
    const run = async <R>(id: string, params?: unknown) => {
      const result = await commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    };
    const track = () => {
      const found = store.project.tracks.find((t) => t.name === 'track');
      return found?.kind === 'instrument' ? found : undefined;
    };
    return { store, history, run, track, pitches: () => track()!.clips.map((c) => c.notes.map((n) => n.pitch).join(' ')) };
  }

  it('words become a track with a tune, chords and parts; again it is another one; all goes with one undo', async () => {
    const { store, history, run, track, pitches } = setup();
    expect(await run('songwriting.tune', { words: WORDS })).toEqual({ left: [], kept: false });
    expect(store.project.sections).toHaveLength(2);
    expect(store.project.chords!.at(-1)).toMatchObject({ tick: 7 * BAR, chord: 'C' });
    expect(track()).toMatchObject({ instrument: { gmProgram: 73 } });
    expect(
      track()!
        .lyrics!.map((l) => l.text)
        .join(''),
    ).toContain('Regen fällt auf unsre Stadt ');
    const first = pitches();
    await run('songwriting.tune');
    expect(pitches()).not.toEqual(first);
    // with a piano, or the chords would not be heard
    expect([store.project.tracks.map((t) => t.name), track()!.clips.length]).toEqual([['track', 'keys'], 2]);
    history.undo();
    expect(pitches()).toEqual(first);
    history.undo();
    expect([store.project.tracks, store.project.sections, store.project.chords ?? []]).toEqual([[], [], []]);
    await expect(run('songwriting.tune', {})).rejects.toMatchObject({ code: 'songwriting.noWords' });
    await expect(run('songwriting.tune', { words: 'la', mood: 'sad' })).rejects.toMatchObject({ code: 'songwriting.unknown' });
  });

  it('goes along with a song written again, leaves notes changed by hand, and another song', async () => {
    const { store, run, track, pitches } = setup();
    const song = (parts: string, title = 'Rain') => run('session-players.song', { title, parts });
    await song('Intro (2): C\nVerse (4): C | G\nChorus (4): F | C');
    await run('songwriting.tune', { words: WORDS });
    expect(track()!.clips.map((c) => c.startTick / BAR)).toEqual([2, 6]);
    const before = pitches();
    await song('Verse (4): Am | E\nChorus (4): F | C');
    expect(track()!.clips.map((c) => c.startTick / BAR)).toEqual([0, 4]);
    expect(pitches()[0]).not.toBe(before[0]);
    const [clip] = track()!.clips;
    await run('noteClip.setNotes', { id: clip!.id, notes: [{ tick: 0, durationTicks: Q, pitch: 60 }] });
    expect(await run('songwriting.tune')).toEqual({ left: [], kept: true });
    expect(pitches()[0]).toBe('60');
    expect(track()!.lyrics!.some((l) => l.tick < BAR)).toBe(true);
    await run('clip.remove', { id: clip!.id });
    await song('Verse (4): D', 'Sun');
    expect(track()!.clips).toEqual([]);
    expect(partsOf(store.project, 0)).toHaveLength(1);
  });

  it('chords are found for the tune, not for the band, and the band plays them', async () => {
    const { store, run } = setup();
    await run('session-players.play', { players: ['bass'] });
    await expect(run('songwriting.chords')).rejects.toMatchObject({ code: 'songwriting.noTune' });
    const trackId = await run<string>('track.add', { kind: 'instrument', name: 'mine' });
    await run('noteClip.add', { trackId, startTick: 0, notes: ODE.map((n) => ({ ...n, pitch: n.pitch + 2 })) });
    const { key, chords } = await run<{ key: string; chords: string[] }>('songwriting.chords');
    expect([key, chords[0], chords.at(-1)]).toEqual(['D', 'D', 'D']);
    expect(store.project.keyMap[0]).toMatchObject({ tonic: 2, mode: 'major' });
    const bass = store.project.tracks[0]!;
    expect(bass.kind === 'instrument' && bass.clips[0]!.notes[0]!.pitch % 12).toBe(2);
    const other = await run<{ chords: string[] }>('songwriting.chords', { other: true, each: 2 });
    expect(other.chords).toHaveLength(4);
    await expect(run('songwriting.chords', { each: 3 })).rejects.toMatchObject({ code: 'songwriting.unknown' });
  });
});
