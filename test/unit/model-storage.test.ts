import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { CommandRegistry } from '@/commands/registry';
import { createProject, createTrack, CURRENT_SCHEMA, migrateProject } from '@/project/schema';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { registerProjectCommands } from '@/project/projectCommands';
import { createPluginStorage } from '@/plugin-host/pluginStorage';
import { createProjectRepo } from '@/project/projectRepo';
import { createProjectSession } from '@/project/projectSession';
import { createSettingsRepo } from '@/settings/settingsRepo';
import { TonwerkDb } from '@/shared/storage/db';

let dbCounter = 0;
const freshDb = () => new TonwerkDb(`test-${++dbCounter}`);

describe('project schema', () => {
  it('creates a valid empty project', () => {
    const p = createProject('Test');
    expect(p.schema).toBe(CURRENT_SCHEMA);
    expect(p.tempoMap[0]?.bpm).toBe(120);
    expect(migrateProject(p).ok).toBe(true);
  });

  it('creates tracks of every kind', () => {
    expect(createTrack('tab', 'Gitarre')).toMatchObject({ kind: 'tab', tuning: [40, 45, 50, 55, 59, 64], hidden: false });
    expect(createTrack('audio', 'Gesang')).toMatchObject({ kind: 'audio', clips: [] });
    expect(createTrack('chords', 'Akkorde')).toMatchObject({ kind: 'chords', lines: [] });
  });

  it('rejects garbage and future versions without throwing', () => {
    expect(migrateProject(null).ok).toBe(false);
    expect(migrateProject({ schema: 1 }).ok).toBe(false);
    const future = migrateProject({ ...createProject(), schema: 99 });
    expect(future.ok || future.error.code).toBe('project.tooNew');
  });

  it('fills missing optional fields with defaults', () => {
    const r = migrateProject({ schema: 1, id: 'x', title: 'Alt', tracks: [] });
    expect(r.ok && r.value.meterMap[0]?.numerator).toBe(4);
  });
});

describe('project commands', () => {
  beforeEach(() => setActivePinia(createPinia()));

  function setup() {
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
    const last = { get: async () => undefined, set: async () => {} };
    const session = createProjectSession(store, history, createProjectRepo(freshDb()), last, async () => () => {});
    registerProjectCommands(commands, store, history, session);
    return { store, history, commands };
  }

  it('tracks go into folders and out again, next to each other; a folder sends, but is none to send to', async () => {
    const { store, history, commands } = setup();
    const run = async <R>(id: string, params: unknown) => {
      const r = await commands.execute<R>(id, params);
      if (!r.ok) {
        throw r.error;
      }
      return r.value;
    };
    const add = (name: string, kind = 'audio') => run<string>('track.add', { kind, name });
    const names = () => store.project.tracks.map((t) => (t.folder ? `-${t.name}` : t.name)).join(' ');
    const [voice, kick, , snare] = [await add('Voice'), await add('Kick'), await add('Bass'), await add('Snare')];
    const bus = await add('Reverb', 'bus');
    const drums = await run<string>('folder.add', { name: 'Drums', trackIds: [kick, snare] });
    expect(names()).toBe('Voice Drums -Kick -Snare Bass Reverb');
    await run('folder.put', { trackId: voice, folder: drums });
    expect(names()).toBe('Drums -Kick -Snare -Voice Bass Reverb');
    await run('folder.put', { trackId: kick, folder: '' });
    expect(names()).toBe('Drums -Snare -Voice Kick Bass Reverb');
    // a new folder for a track in the middle of another one
    const other = await run<string>('folder.add', { name: 'Other', trackIds: [snare] });
    expect(names()).toBe('Drums -Voice Other -Snare Kick Bass Reverb');
    history.undo();
    expect(names()).toBe('Drums -Snare -Voice Kick Bass Reverb');

    await run('track.set', { id: drums, folded: true });
    await run('send.add', { trackId: drums, target: bus });
    await expect(run('track.set', { id: bus, folded: true })).rejects.toMatchObject({ code: 'folder.invalid' });
    await expect(run('send.add', { trackId: kick, target: drums })).rejects.toMatchObject({ code: 'send.invalid' });
    await expect(run('folder.put', { trackId: bus, folder: drums })).rejects.toMatchObject({ code: 'folder.invalid' });
    await expect(run('folder.add', { name: 'Empty', trackIds: [] })).rejects.toMatchObject({ code: 'folder.invalid' });
    expect(other).toBeTruthy();
    await run('track.set', { id: kick, frozen: true });
    await expect(run('track.set', { id: bus, frozen: true })).rejects.toMatchObject({ code: 'track.cannotFreeze' });
    await run('track.set', { id: kick, frozen: false });
    expect(store.project.tracks.find((t) => t.id === kick)).not.toHaveProperty('frozen');
    // an effect of the kick that listens to the folder would hear itself
    await run('insert.add', { trackId: kick, effect: 'x.duck' });
    const slot = store.project.tracks.find((t) => t.id === kick)!.inserts[0]!.id;
    await run('insert.set', { trackId: kick, id: slot, key: drums });
    await expect(run('folder.put', { trackId: kick, folder: drums })).rejects.toMatchObject({ code: 'insert.loop' });

    await run('track.remove', { id: drums });
    expect(names()).toBe('Snare Voice Kick Bass Reverb');
    history.undo();
    expect(names()).toBe('Drums -Snare -Voice Kick Bass Reverb');
  });

  it('a smart control turns what it is mapped to, one undo step a turn, and lets go of an effect that goes', async () => {
    const { store, history, commands } = setup();
    const run = async <R>(id: string, params: unknown) => {
      const r = await commands.execute<R>(id, params);
      if (!r.ok) {
        throw r.error;
      }
      return r.value;
    };
    const trackId = await run<string>('track.add', { kind: 'audio', name: 'Voice' });
    const verb = await run<string>('insert.add', { trackId, effect: 'x.verb', params: { mix: 15 } });
    const maps = [
      { target: `insert:${verb}:mix`, from: 0, to: 60 },
      { target: 'pan', from: 0, to: -1 },
    ];
    const id = await run<string>('control.add', { trackId, name: 'Room', maps });
    const voice = () => store.project.tracks[0]!;
    // the knob starts where its first target is
    expect(voice().controls![0]!.value).toBe(0.25);
    for (const value of [0.4, 0.6, 0.5]) {
      await run('control.set', { trackId, id, value });
    }
    expect([voice().inserts[0]!.params.mix, voice().pan]).toEqual([30, -0.5]);
    history.undo();
    expect([voice().inserts[0]!.params.mix, voice().controls![0]!.value]).toEqual([15, 0.25]);
    await expect(run('control.add', { trackId, name: 'Bad', maps: [{ target: 'insert:nope:mix', from: 0, to: 1 }] })).rejects.toMatchObject(
      {
        code: 'control.invalid',
      },
    );
    await run('automation.set', { trackId, target: `control:${id}`, points: [{ tick: 0, value: 3 }] });
    expect(voice().automation![0]!.points[0]!.value).toBe(1);
    await run('insert.remove', { trackId, id: verb });
    expect(voice().controls![0]!.maps).toEqual([{ target: 'pan', from: 0, to: -1 }]);
    await run('control.remove', { trackId, id });
    expect([voice().controls, voice().automation]).toEqual([[], []]);
  });

  it('the master has effects of its own, reached as the track `master`, never driven by a track', async () => {
    const { store, history, commands } = setup();
    const run = async <R>(id: string, params: unknown) => {
      const r = await commands.execute<R>(id, params);
      if (!r.ok) {
        throw r.error;
      }
      return r.value;
    };
    const voice = await run<string>('track.add', { kind: 'audio', name: 'Voice' });
    const id = await run<string>('insert.add', { trackId: 'master', effect: 'x.limiter', params: { gain: 3 } });
    await run('insert.set', { trackId: 'master', id, params: { gain: 6 } });
    expect(store.project.masterInserts).toEqual([{ id, effect: 'x.limiter', bypass: false, params: { gain: 6 } }]);
    await expect(run('insert.set', { trackId: 'master', id, key: voice })).rejects.toMatchObject({ code: 'insert.loop' });
    await run('insert.remove', { trackId: 'master', id });
    expect(store.project.masterInserts).toEqual([]);
    history.undo();
    expect(store.project.masterInserts?.[0]?.params.gain).toBe(6);
  });

  it('a fader moved is one undo step; sends go to buses only, and away with them', async () => {
    const { store, history, commands } = setup();
    const run = async <R>(id: string, params: unknown) => {
      const r = await commands.execute<R>(id, params);
      if (!r.ok) {
        throw r.error;
      }
      return r.value;
    };
    const voice = await run<string>('track.add', { kind: 'audio', name: 'Voice' });
    const bus = await run<string>('track.add', { kind: 'bus', name: 'Reverb' });
    for (const volumeDb of [-1, -2, -3, -4]) {
      await run('track.set', { id: voice, volumeDb });
    }
    await run('project.setMaster', { volumeDb: -3 });
    expect(history.undoLabel).toBe('commands.projectSetMaster');
    history.undo();
    expect(store.project.masterDb).toBeUndefined();
    history.undo();
    expect(store.project.tracks[0]!.volumeDb).toBe(0);

    const slot = await run<string>('insert.add', { trackId: voice, effect: 'x.eq', params: { low: 3, junk: 'no' } });
    for (const low of [1, 2, 3]) {
      await run('insert.set', { trackId: voice, id: slot, params: { low } });
    }
    await run('insert.set', { trackId: voice, id: slot, bypass: true });
    expect(store.project.tracks[0]!.inserts).toEqual([{ id: slot, effect: 'x.eq', bypass: true, params: { low: 3 } }]);
    history.undo();
    history.undo();
    expect(store.project.tracks[0]!.inserts[0]!.params).toEqual({ low: 3 });
    await run('insert.remove', { trackId: voice, id: slot });
    expect(store.project.tracks[0]!.inserts).toEqual([]);

    for (const tick of [0, 960]) {
      await run('automation.set', {
        trackId: voice,
        target: 'volume',
        points: [
          { tick: 3840, value: -6 },
          { tick, value: 99 },
        ],
      });
    }
    expect(store.project.tracks[0]!.automation).toEqual([
      {
        target: 'volume',
        points: [
          { tick: 960, value: 6 },
          { tick: 3840, value: -6 },
        ],
      },
    ]);
    history.undo(); // both steps were one
    expect(store.project.tracks[0]!.automation ?? []).toEqual([]);
    await run('automation.set', { trackId: voice, target: 'pan', points: [] });
    // moves written while the song plays: what lay under them gives way, a new line holds the value from before
    await run('automation.write', { trackId: voice, target: 'pan', from: 960, tick: 960, value: 0.5, before: 0 });
    await run('automation.write', { trackId: voice, target: 'pan', from: 960, tick: 1440, value: -0.5 });
    expect(store.project.tracks[0]!.automation).toEqual([
      {
        target: 'pan',
        points: [
          { tick: 959, value: 0 },
          { tick: 960, value: 0.5 },
          { tick: 1440, value: -0.5 },
        ],
      },
    ]);
    await run('automation.write', { trackId: voice, target: 'pan', from: 900, tick: 1500, value: 0 });
    expect(store.project.tracks[0]!.automation![0]!.points).toEqual([{ tick: 1500, value: 0 }]);
    history.undo(); // the pass was one step
    expect(store.project.tracks[0]!.automation).toEqual([]);
    expect(store.project.tracks[0]!.automation).toEqual([]);

    const send = await run<string>('send.add', { trackId: voice, target: bus });
    await expect(run('send.add', { trackId: voice, target: bus })).rejects.toMatchObject({ code: 'send.twice' });
    await expect(run('send.add', { trackId: bus, target: voice })).rejects.toMatchObject({ code: 'send.invalid' });
    await run('send.set', { trackId: voice, id: send, levelDb: -3, preFader: true });
    expect(store.project.tracks[0]!.sends).toEqual([{ id: send, target: bus, levelDb: -3, preFader: true }]);
    await run('track.set', { id: voice, trimDb: 30, phase: true });
    expect(store.project.tracks[0]).toMatchObject({ trimDb: 24, phase: true });
    // a VCA fader: tracks follow it until it goes
    const vca = await run<string>('vca.add', { name: 'All' });
    await run('track.set', { id: voice, vca });
    await run('vca.set', { id: vca, volumeDb: -6, mute: true });
    expect(store.project.vcas).toEqual([{ id: vca, name: 'All', volumeDb: -6, mute: true }]);
    await expect(run('track.set', { id: voice, vca: 'x' })).rejects.toMatchObject({ code: 'vca.notFound' });
    await run('vca.remove', { id: vca });
    expect([store.project.vcas, store.project.tracks[0]!.vca]).toEqual([[], undefined]);
    // a key (sidechain): the bus drives an effect of the voice – unless the sound would go round
    const duck = await run<string>('insert.add', { trackId: voice, effect: 'fx-basic.duck' });
    await expect(run('insert.set', { trackId: voice, id: duck, key: bus })).rejects.toMatchObject({ code: 'insert.loop' });
    await run('send.remove', { trackId: voice, id: send });
    await run('insert.set', { trackId: voice, id: duck, key: bus });
    expect(store.project.tracks[0]!.inserts[0]!.key).toBe(bus);
    await expect(run('send.add', { trackId: voice, target: bus })).rejects.toMatchObject({ code: 'insert.loop' });
    await expect(run('insert.set', { trackId: voice, id: duck, key: voice })).rejects.toMatchObject({ code: 'insert.loop' });
    await run('track.remove', { id: bus });
    expect(store.project.tracks[0]!.inserts[0]!.key).toBeUndefined();
  });

  it('puts a kept state of the open project back, and undoes that', async () => {
    const { store, history, commands } = setup();
    const run = async (id: string, params?: unknown) => {
      const result = await commands.execute(id, params);
      if (!result.ok) {
        throw result.error;
      }
    };
    await run('track.add', { kind: 'audio', name: 'Kept' });
    const kept = JSON.parse(JSON.stringify({ ...store.project, id: 'elsewhere', title: 'Before' }));
    await run('track.add', { kind: 'audio', name: 'Later' });
    store.project.vcas = [{ id: 'v', name: 'VCA', volumeDb: 0, mute: false }];
    const id = store.project.id;
    await run('project.restore', { project: kept });
    expect([store.project.id, store.project.title, store.project.tracks.map((t) => t.name), store.project.vcas]).toEqual([
      id,
      'Before',
      ['Kept'],
      undefined,
    ]);
    history.undo();
    expect(store.project.tracks.map((t) => t.name)).toEqual(['Kept', 'Later']);
    await expect(run('project.restore', { project: { schema: 99 } })).rejects.toMatchObject({ code: 'project.tooNew' });
  });

  it('sets tempo changes and ramps, and removes them again', async () => {
    const { store, commands } = setup();
    const run = async (id: string, params?: unknown) => {
      const result = await commands.execute(id, params);
      if (!result.ok) {
        throw result.error;
      }
    };
    await run('tempo.set', { tick: 3840, bpm: 90 });
    await run('tempo.set', { tick: 0, bpm: 120, ramp: true });
    expect(store.project.tempoMap).toEqual([
      { tick: 0, bpm: 120, ramp: true },
      { tick: 3840, bpm: 90 },
    ]);
    await run('tempo.set', { tick: 0, bpm: 100 });
    expect(store.project.tempoMap[0]).toEqual({ tick: 0, bpm: 100, ramp: true });
    await run('tempo.set', { tick: 0, bpm: 100, ramp: false });
    expect(store.project.tempoMap[0]).toEqual({ tick: 0, bpm: 100 });
    await expect(run('tempo.remove', { tick: 0 })).rejects.toMatchObject({ code: 'tempo.notFound' });
    await run('tempo.remove', { tick: 3840 });
    expect(store.project.tempoMap).toEqual([{ tick: 0, bpm: 100 }]);
    await expect(run('tempo.set', { tick: 0, bpm: 500 })).rejects.toMatchObject({ code: 'project.invalidTempo' });
    // all changes at once, in order and from the start
    const waltz = [{ bar: 0, numerator: 3, denominator: 4 }];
    await run('project.setMaps', { tempoMap: [{ tick: 0, bpm: 90 }], meterMap: waltz });
    expect(store.project).toMatchObject({ tempoMap: [{ tick: 0, bpm: 90 }], meterMap: waltz });
    const wrong = {
      tempoMap: [{ tick: 960, bpm: 90 }],
      meterMap: [{ bar: 0, numerator: 3, denominator: 5 }],
      keyMap: [{ tick: 0, tonic: 12, mode: 'major' }],
    };
    for (const [map, code] of [
      ['tempoMap', 'invalidTempo'],
      ['meterMap', 'invalidMeter'],
      ['keyMap', 'invalidKey'],
    ] as const) {
      await expect(run('project.setMaps', { [map]: wrong[map] })).rejects.toMatchObject({ code: `project.${code}` });
    }
  });

  it('removes one track of several', async () => {
    const { store, history, commands } = setup();
    const ids = [];
    for (const name of ['a', 'b', 'c']) {
      const added = await commands.execute<string>('track.add', { kind: 'audio', name });
      ids.push(added.ok && added.value);
    }
    expect(await commands.execute('track.remove', { id: ids[1] })).toMatchObject({ ok: true });
    expect(store.project.tracks.map((t) => t.name)).toEqual(['a', 'c']);
    history.undo();
    expect(store.project.tracks.map((t) => t.name)).toEqual(['a', 'b', 'c']);
  });

  it('adds, changes and removes tracks with undo', async () => {
    const { store, commands } = setup();
    const added = await commands.execute<string>('track.add', { kind: 'tab', name: 'Gitarre' });
    expect(added.ok).toBe(true);
    const id = added.ok ? added.value : '';
    await commands.execute('track.set', { id, hidden: true, volumeDb: 50 });
    expect(store.project.tracks[0]).toMatchObject({ hidden: true, volumeDb: 12 });
    expect(store.canUndo).toBe(true);
    await commands.execute('edit.undo');
    expect(store.project.tracks[0]?.hidden).toBe(false);
    await commands.execute('track.remove', { id });
    expect(store.project.tracks).toHaveLength(0);
    await commands.execute('edit.undo');
    expect(store.project.tracks).toHaveLength(1);
  });

  it('validates parameters', async () => {
    const { commands } = setup();
    const bad = await commands.execute('track.add', { kind: 'kazoo' });
    expect(bad.ok || bad.error.code).toBe('track.invalidKind');
    const empty = await commands.execute('project.rename', { title: '  ' });
    expect(empty.ok || empty.error.code).toBe('project.emptyTitle');
  });

  it('a new project clears the history', async () => {
    const { store, commands } = setup();
    await commands.execute('project.rename', { title: 'Song A' });
    await commands.execute('project.new', { title: 'Song B' });
    expect(store.project.title).toBe('Song B');
    expect(store.canUndo).toBe(false);
  });
});

describe('storage', () => {
  it('stores settings', async () => {
    const repo = createSettingsRepo(freshDb());
    expect(await repo.get('theme', 'system')).toBe('system');
    await repo.set('theme', 'dark');
    expect(await repo.get('theme', 'system')).toBe('dark');
    expect(await repo.all()).toEqual({ theme: 'dark' });
  });

  it('saves, lists and loads projects', async () => {
    const repo = createProjectRepo(freshDb());
    const p = createProject('Mein Song');
    p.tracks.push(createTrack('tab', 'Gitarre'));
    await repo.save(p);
    expect((await repo.list()).map((x) => x.title)).toEqual(['Mein Song']);
    const loaded = await repo.load(p.id);
    expect(loaded.ok && loaded.value.tracks[0]?.name).toBe('Gitarre');
    await repo.remove(p.id);
    const gone = await repo.load(p.id);
    expect(gone.ok || gone.error.code).toBe('project.notFound');
  });

  it('counts an audio source as used when a saved project or a plugin’s data mentions it', async () => {
    const db = freshDb();
    const repo = createProjectRepo(db);
    const p = createProject('Song');
    p.tracks.push(createTrack('audio', 'a'));
    await repo.save({ ...p, title: 'rec-in-song' });
    await createPluginStorage(db, 'snapshots').set('kept', { project: { note: 'rec-in-snapshot' } });
    const used = await repo.mentions();
    expect([used('rec-in-song'), used('rec-in-snapshot'), used('rec-gone')]).toEqual([true, true, false]);
  });

  it('gives each plugin its own key space', async () => {
    const db = freshDb();
    const a = createPluginStorage(db, 'a');
    const b = createPluginStorage(db, 'b');
    await a.set('count', 1);
    expect(await b.get('count', 0)).toBe(0);
    expect(await a.keys()).toEqual(['count']);
    await a.delete('count');
    expect(await a.get('count', 0)).toBe(0);
  });
});
