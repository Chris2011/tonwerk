import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import { timelineOf, type PluginContext } from '@/plugin-api';
import { notationEditorPlugin } from '@/plugins/builtin/notation-editor';
import { sessionPlayersPlugin } from '@/plugins/builtin/session-players';
import { songwritingPlugin } from '@/plugins/builtin/songwriting';
import { easiestShift, simplerChords, thinNotes } from '@/plugins/builtin/songwriting/simpler';
import type { Simpler } from '@/plugins/builtin/songwriting/simplerCommand';
import { registerChordCommands } from '@/project/chordCommands';
import { registerClipCommands } from '@/project/clipCommands';
import { registerProjectCommands } from '@/project/projectCommands';
import { createProjectRepo } from '@/project/projectRepo';
import { createProjectSession } from '@/project/projectSession';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { registerSectionCommands } from '@/project/sectionCommands';
import { registerTabCommands } from '@/project/tabCommands';
import { registerTimeCommands } from '@/project/timeCommands';
import { TonwerkDb } from '@/shared/storage/db';
import { theory } from '@/theory/startTheory';

const Q = 960 as const;
const BAR = 4 * Q;
const timelineIn = (numerator: number, denominator: number) =>
  timelineOf({ ppq: Q, tempoMap: [{ tick: 0, bpm: 120 }], meterMap: [{ bar: 0, numerator, denominator }] });
const common = timelineIn(4, 4);
/** "0:1/2:64" – where, how long (in quarters) and which. */
const notesOf = (text: string) =>
  text.split(' ').map((word) => {
    const [at, length, pitch] = word.split(':').map(Number);
    return { tick: Math.round(at! * Q), durationTicks: Math.round(length! * Q), pitch: pitch!, velocity: 90 };
  });
const textOf = (notes: readonly { tick: number; durationTicks: number; pitch: number }[]) =>
  notes.map((n) => `${n.tick / Q}:${n.durationTicks / Q}:${n.pitch}`).join(' ');
const thin = (text: string, level: 'easier' | 'easiest', timeline = common, sung = new Set<number>()) =>
  textOf(thinNotes(notesOf(text), level, { timeline, ppq: Q, sung }));

describe('fewer notes', () => {
  it('drops sixteenths between the eighths, and eighths between the beats', () => {
    const run = '0:0.25:60 0.25:0.25:62 0.5:0.25:64 0.75:0.25:65 1:0.5:67 1.5:0.5:65 2:2:64';
    expect(thin(run, 'easier')).toBe('0:0.5:60 0.5:0.5:64 1:0.5:67 1.5:0.5:65 2:2:64');
    expect(thin(run, 'easiest')).toBe('0:1:60 1:1:67 2:2:64');
  });

  it('straightens what stands beside the steps, and is done after one go', () => {
    const once = thin('0:0.25:60 0.25:0.5:62 0.75:0.25:64 1:0.34:60 1.33:0.34:62 1.67:0.33:64', 'easier');
    expect(once).toBe('0:0.5:60 0.5:0.5:62 1:0.5:60 1.5:0.5:62');
    expect(thin(once, 'easier')).toBe(once);
  });

  it('keeps the tune and the bass of a chord, also when it is strummed, and a rest', () => {
    const strum = '0:1:40 0.01:1:47 0.02:1:52 0.03:1:56 0.04:1:59 0.05:1:64 3:1:64';
    expect(thin(strum, 'easier')).toBe('0:1:64 0:1:59 0:1:40 3:1:64');
    expect(thin(strum, 'easiest')).toBe('0:1:64 0:1:40 3:1:64');
  });

  it('lets a bass ring on below a tune', () => {
    expect(thin('0:4:36 0:1:60 1:1:62 1.5:0.25:64 2:2:65', 'easiest')).toBe('0:1:60 0:4:36 1:1:62 2:2:65');
  });

  it('counts 6/8 in its two beats', () => {
    const text = '0:0.5:60 0.5:0.5:62 1:0.5:64 1.5:1:65 2.5:0.5:64';
    expect(thin(text, 'easier', timelineIn(6, 8))).toBe(text);
    expect(thin(text, 'easiest', timelineIn(6, 8))).toBe('0:1.5:60 1.5:1.5:65');
  });

  it('moves a note over the bar line only when it is held over it', () => {
    expect(thin('0:1:60 3.5:0.5:62', 'easiest')).toBe('0:1:60 3:1:62');
    expect(thin('0:1:60 3.5:2.5:62', 'easiest')).toBe('0:1:60 4:2:62');
  });

  it('leaves every syllable its note', () => {
    expect(thin('0:0.5:60 0.5:0.25:62 0.75:0.25:64 1:1:65', 'easiest', common, new Set([0, 0.5 * Q]))).toBe('0:0.5:60 0.5:0.25:62 1:1:65');
  });
});

describe('simpler chords and keys', () => {
  it('takes plain chords; much simpler one a bar', () => {
    const chords = ['Am7', 'D7/F#', 'Gmaj7', 'C'].map((chord, i) => ({ tick: (i * BAR) / 2, chord }));
    expect(simplerChords(chords, 'easier', common, theory).map((c) => c.chord)).toEqual(['Am', 'D', 'G', 'C']);
    const uneven = [...chords.slice(0, 2), { tick: BAR, chord: 'G' }, { tick: BAR + Q, chord: 'Em7' }];
    expect(simplerChords(uneven, 'easiest', common, theory)).toEqual([
      { tick: 0, chord: 'Am' },
      { tick: BAR, chord: 'Em' },
    ]);
  });

  it('finds a near key that is easy, and leaves one that is easy enough', () => {
    const scale = [0, 2, 4, 5, 7, 9, 11, 12].map((step) => ({ pitch: 60 + step, durationTicks: Q }));
    const chords = ['C', 'G', 'Am', 'F'].map((chord) => ({ chord, lasts: BAR }));
    const shift = (by: number, fits: (by: number) => boolean = () => true) =>
      easiestShift(
        scale.map((n) => ({ ...n, pitch: n.pitch + by })),
        chords.map((c) => ({ ...c, chord: theory.transposeChord(c.chord, by) })),
        theory,
        fits,
      );
    expect([shift(0), shift(7), shift(1), shift(-1)]).toEqual([0, 0, -1, 1]);
    // from A♭ to G, and from F♯ up where down is too low
    expect(shift(8)).toBe(-1);
    expect(shift(6, (by) => by >= 0)).toBe(1);
  });
});

describe('the song made simpler', () => {
  beforeEach(() => setActivePinia(createPinia()));
  let dbNumber = 0;
  function setup() {
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
    const info = async () => ({ sampleRate: 48_000, frames: 0, channels: 1 });
    const repo = createProjectRepo(new TonwerkDb(`test-simpler-${dbNumber++}`));
    const last = { get: async () => undefined, set: async () => {} };
    registerProjectCommands(
      commands,
      store,
      history,
      createProjectSession(store, history, repo, last, async () => () => {}),
    );
    registerClipCommands(commands, store, info);
    registerTabCommands(commands, store);
    registerSectionCommands(commands, store);
    registerTimeCommands(commands, store, info);
    registerChordCommands(commands, store);
    const nothing = () => undefined;
    const ctx = {
      commands,
      project: { get: () => store.project },
      i18n: { t: (key: string) => key.split('.').at(-1)!, registerMessages: nothing },
      ui: { registerRoute: nothing, registerHomeTile: nothing, registerHomeStart: nothing, toast: nothing },
      glossary: { registerTerm: nothing },
      guides: { register: nothing },
      services: { get: (id: string) => ({ theory, audio: { store: { info } } })[id] },
    } as unknown as PluginContext;
    for (const plugin of [notationEditorPlugin, sessionPlayersPlugin, songwritingPlugin]) {
      void plugin.activate(ctx);
    }
    const run = async <R>(id: string, params?: unknown) => {
      const result = await commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    };
    const track = (id: string) => {
      const found = store.project.tracks.find((t) => t.id === id);
      return found?.kind === 'instrument' ? found : undefined;
    };
    const add = async (text: string, name = 'mine') => {
      const id = await run<string>('track.add', { kind: 'instrument', name });
      await run('noteClip.add', { trackId: id, startTick: 0, lengthTicks: 2 * BAR, notes: notesOf(text) });
      return id;
    };
    return { store, history, run, track, add, simplify: (p?: unknown) => run<Simpler>('songwriting.simplify', p) };
  }
  // in A♭, with sixteenths
  const TUNE = '0:0.25:68 0.25:0.25:70 0.5:0.5:72 1:1:75 2:2:73 4:1:72 5:1:70 6:2:68';

  it('moves key, chords, notes and band together, in one undo step', async () => {
    const { store, history, track, add, run, simplify } = setup();
    const id = await add(TUNE);
    await run('chord.write', {
      chords: [
        { tick: 0, chord: 'Abmaj7' },
        { tick: BAR, chord: 'Db7' },
      ],
    });
    await run('project.setKey', { tonic: 8, mode: 'major' });
    await run('session-players.play', { players: ['bass'] });
    const before = JSON.stringify(store.project);
    const done = await simplify();
    expect(done).toMatchObject({ key: 'G', moved: -1, before: 8, after: 7, changed: true, recorded: false });
    expect(textOf(track(id)!.clips[0]!.notes)).toBe('0:0.5:67 0.5:0.5:71 1:1:74 2:2:72 4:1:71 5:1:69 6:2:67');
    expect(store.project.chords).toEqual([
      { tick: 0, chord: 'G' },
      { tick: BAR, chord: 'C' },
    ]);
    expect(store.project.keyMap[0]).toMatchObject({ tonic: 7 });
    const bass = store.project.tracks.find((t) => t.id !== id)!;
    expect(bass.kind === 'instrument' && bass.clips[0]!.made && bass.clips[0]!.notes[0]!.pitch % 12).toBe(7);
    expect(await simplify()).toMatchObject({ changed: false, moved: 0 });
    history.undo();
    expect(JSON.parse(JSON.stringify(store.project))).toMatchObject({ ...JSON.parse(before), meta: {} });
  });

  it('changes only what is asked for, on the track asked for', async () => {
    const { store, track, add, simplify } = setup();
    const [one, two] = [await add(TUNE), await add(TUNE, 'other')];
    expect(await simplify({ keep: ['key', 'chords'], level: 'easiest', trackId: two })).toMatchObject({ moved: 0, before: 8, after: 6 });
    expect([track(one)!.clips[0]!.notes.length, track(two)!.clips[0]!.notes.length]).toEqual([8, 6]);
    expect(store.project.chords ?? []).toEqual([]);
    await expect(simplify({ level: 'very' })).rejects.toMatchObject({ code: 'songwriting.unknown' });
    await expect(simplify({ keep: ['tempo'] })).rejects.toMatchObject({ code: 'songwriting.unknown' });
    await expect(simplify({ trackId: 'x' })).rejects.toMatchObject({ code: 'songwriting.noTune' });
  });

  it('stays in the key of a recording, and says so; an empty song has nothing to change', async () => {
    const { add, run, simplify } = setup();
    await expect(simplify()).rejects.toMatchObject({ code: 'songwriting.nothing' });
    await add(TUNE);
    expect(await simplify({ keep: ['chords', 'notes'] })).toMatchObject({ key: 'G', moved: -1 });
    await run('edit.undo').catch(() => undefined);
    const trackId = await run<string>('track.add', { kind: 'audio', name: 'voice' });
    await run('clip.add', { trackId, sourceId: 's', startTick: 0, lengthSamples: 100 });
    expect(await simplify()).toMatchObject({ moved: 0, recorded: true, after: 7 });
  });

  it('takes clips that lie on each other as one part, and is done after one go', async () => {
    const { track, run, simplify } = setup();
    const trackId = await run<string>('track.add', { kind: 'instrument', name: 'mine' });
    for (let i = 0; i < 16; i++) {
      const notes = [{ tick: 0, durationTicks: Q / 4, pitch: 60 + (i % 5) }];
      await run('noteClip.add', { trackId, startTick: (i * Q) / 4, notes });
    }
    expect(await simplify({ level: 'easiest', keep: ['key'] })).toMatchObject({ before: 16, after: 4 });
    expect(track(trackId)!.clips.map((c) => c.startTick / Q)).toEqual([0, 1, 2, 3]);
    expect(await simplify({ level: 'easiest', keep: ['key'] })).toMatchObject({ changed: false });
  });

  it('a tab stays a tab, the words of a tune keep their notes', async () => {
    const { store, track, add, run, simplify } = setup();
    const id = await add(TUNE);
    await run('notation-editor.fromNotes', { clipId: track(id)!.clips[0]!.id, instrument: 'guitar' });
    await simplify();
    expect(track(id)!.clips[0]!.tab?.measures).toHaveLength(2);
    expect(track(id)!.clips[0]!.notes).toHaveLength(7);
    await run('track.remove', { id });
    await run('songwriting.tune', { words: 'Regen fällt auf unsre Stadt', mood: 'lively' });
    await simplify({ level: 'easiest' });
    const singer = store.project.tracks.find((t) => t.kind === 'instrument' && t.lyrics?.length);
    const [ticks, words] = singer?.kind === 'instrument' ? [singer.clips[0]!.notes.map((n) => n.tick), singer.lyrics!] : [[], []];
    expect(words.length).toBe(7);
    expect(words.every((w) => ticks.includes(w.tick))).toBe(true);
  });
});
