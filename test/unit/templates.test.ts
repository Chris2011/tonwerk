import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandRegistry } from '@/commands/registry';
import type { PluginContext } from '@/plugin-api';
import { EFFECTS } from '@/plugins/builtin/fx-basic/effects';
import { BEATS } from '@/plugins/builtin/beat-maker/steps';
import { registerSmart } from '@/plugins/builtin/mixer/smart';
import { fill } from '@/plugins/builtin/templates/fill';
import en from '@/plugins/builtin/templates/i18n/en.json';
import { createOwn } from '@/plugins/builtin/templates/own';
import { SONGS } from '@/plugins/builtin/templates/songs';
import { registerProjectCommands } from '@/project/projectCommands';
import { createProjectRepo } from '@/project/projectRepo';
import { createProjectSession } from '@/project/projectSession';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { registerSectionCommands } from '@/project/sectionCommands';
import { TonwerkDb } from '@/shared/storage/db';

let dbs = 0;

/** The project commands and the knobs of the mixer, with an empty song. */
function setup() {
  const store = useProjectStore();
  const history = createProjectHistory(store);
  const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
  const last = { get: async () => undefined, set: async () => {} };
  const repo = createProjectRepo(new TonwerkDb(`templates-${++dbs}`));
  registerProjectCommands(
    commands,
    store,
    history,
    createProjectSession(store, history, repo, last, async () => () => {}),
  );
  registerSectionCommands(commands, store);
  const kept = new Map<string, string>();
  const ctx = {
    commands,
    project: { get: () => store.project },
    i18n: { t: (key: string) => key },
    services: { get: () => ({ list: () => EFFECTS }) },
    storage: {
      get: async (key: string, fallback: unknown) => JSON.parse(kept.get(key) ?? JSON.stringify(fallback)),
      set: async (key: string, value: unknown) => void kept.set(key, JSON.stringify(value)),
    },
  } as unknown as PluginContext;
  const run = async <R>(id: string, params: unknown) => {
    const result = await commands.execute<R>(id, params);
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  };
  return { store, history, commands, ctx, run };
}

describe('song templates', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('every template names what there is: beats, effects with presets, texts', () => {
    for (const song of SONGS) {
      expect(en.templates.songs).toHaveProperty(song.id);
      expect(song.beat === undefined || BEATS.some((b) => b.id === song.beat)).toBe(true);
      song.parts.forEach(([part]) => expect(en.templates.parts).toHaveProperty(part));
      for (const track of song.tracks) {
        expect(en.templates.tracks).toHaveProperty(track.id);
        for (const [effect, preset] of track.effects ?? []) {
          expect(EFFECTS.find((e) => e.id === effect)?.presets.map((p) => p.id)).toContain(preset);
        }
      }
    }
  });

  it('fills a song with parts and tracks that sound – also with the beat maker off', async () => {
    const { store, ctx } = setup();
    registerSmart(ctx);
    await fill(
      ctx,
      SONGS.find((s) => s.id === 'rock')!,
    );
    expect(store.project.tempoMap[0]!.bpm).toBe(112);
    expect(store.project.sections).toHaveLength(6);
    expect(store.project.sections.at(-1)!.endTick).toBe(40 * 4 * 960);
    const [guitar, bass] = store.project.tracks;
    expect(guitar).toMatchObject({ kind: 'audio', volumeDb: -3 });
    expect(guitar!.inserts.map((i) => i.effect)).toEqual(['fx-basic.amp', 'fx-basic.reverb']);
    expect(guitar!.controls).toMatchObject([{ name: 'mixer.smart.room', value: 0.2 }]);
    expect(bass).toMatchObject({ instrument: { instrumentId: 'sounds.bass' } });
  });

  it('the music of a podcast listens to the folder of the voices; without the mixer there are no knobs', async () => {
    const { store, ctx } = setup();
    await fill(
      ctx,
      SONGS.find((s) => s.id === 'podcast')!,
    );
    const [folder, host, guest, music] = store.project.tracks;
    expect([host!.folder, guest!.folder]).toEqual([folder!.id, folder!.id]);
    expect(host!.controls).toBeUndefined();
    expect(music!.inserts).toMatchObject([{ effect: 'fx-basic.duck', key: folder!.id }]);
  });

  it('keeps a song without its recordings, unless they are wanted', async () => {
    const { store, ctx, run } = setup();
    const trackId = await run<string>('track.add', { kind: 'audio', name: 'Voice' });
    const track = store.project.tracks.find((t) => t.id === trackId)!;
    Object.assign(track, { clips: [{ id: 'c', sourceId: 'rec' }], takes: [{ id: 't', name: '1', clips: [] }], activeTake: 't' });
    const own = createOwn(ctx);
    const plain = await own.keepSong('  Mine ');
    const full = await own.keepSong('', true);
    expect((await own.list()).map((o) => o.name)).toEqual([store.project.title, 'Mine']);
    const song = await own.song(plain);
    expect(song).toMatchObject({ title: 'Mine', tracks: [{ name: 'Voice', clips: [] }] });
    expect(JSON.stringify(song)).not.toContain('"takes"');
    expect(JSON.stringify(await own.song(full))).toContain('rec');
    expect(track).toHaveProperty('takes');
    await own.rename(plain, 'Ours');
    await own.remove(full);
    expect(await own.list()).toEqual([{ id: plain, name: 'Ours', kind: 'song' }]);
    await expect(own.song(full)).rejects.toMatchObject({ code: 'templates.notFound' });
  });

  it('keeps a track and adds one like it, with its sound and without its music; one undo step', async () => {
    const { store, history, ctx, run } = setup();
    const voice = await run<string>('track.add', { kind: 'audio', name: 'Voice' });
    const bus = await run<string>('track.add', { kind: 'bus', name: 'Reverb' });
    const bass = await run<string>('track.add', { kind: 'instrument', name: 'Bass' });
    await run('track.set', { id: bass, instrumentId: 'sounds.bass', volumeDb: -5, pan: 0.5 });
    await run('send.add', { trackId: bass, target: bus });
    const slot = await run<string>('insert.add', { trackId: bass, effect: 'fx-basic.duck', params: { amount: -9 } });
    await run('insert.set', { trackId: bass, id: slot, key: voice });
    await run('control.add', { trackId: bass, name: 'Deep', maps: [{ target: `insert:${slot}:amount`, from: 0, to: -20 }] });
    const own = createOwn(ctx);
    const kept = await own.keepTrack(bass);
    await expect(own.keepTrack(bus)).rejects.toMatchObject({ code: 'track.notFound' });
    await expect(own.song(kept)).rejects.toMatchObject({ code: 'templates.notFound' });

    const added = await own.addTrack(kept);
    const find = (id: string) => store.project.tracks.find((t) => t.id === id)!;
    expect(added).not.toBe(bass);
    expect(find(added)).toMatchObject({ name: 'Bass', volumeDb: -5, pan: 0.5, instrument: { instrumentId: 'sounds.bass' }, clips: [] });
    expect(find(added).inserts).toEqual(find(bass).inserts);
    expect(find(added).controls).toEqual(find(bass).controls);
    expect(find(added).sends).toHaveLength(1);
    history.undo();
    expect(find(added)).toBeUndefined();

    // in another song there is neither the bus nor the voice
    await run('track.remove', { id: voice });
    await run('track.remove', { id: bus });
    const alone = find(await own.addTrack(kept));
    expect(alone.sends).toEqual([]);
    expect(alone.inserts[0]).not.toHaveProperty('key');
    await expect(run('track.addLike', { track: { kind: 'chords' } })).rejects.toMatchObject({ code: 'track.invalidKind' });
  });
});
