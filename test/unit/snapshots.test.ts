import { expect, it, vi } from 'vitest';
import type { PluginContext } from '@/plugin-api';
import { createSnapshots } from '@/plugins/builtin/snapshots/snapshots';

it('keeps states of the open song by name, puts one back, renames and deletes them', async () => {
  const kept = new Map<string, unknown>();
  let project = { id: 'p', title: 'Song', tracks: [{ name: 'Guitar' }] };
  const execute = vi.fn(async () => ({ ok: true, value: undefined }));
  const ctx = {
    project: { get: () => project },
    storage: {
      get: async (key: string, fallback: unknown) => kept.get(key) ?? fallback,
      set: async (key: string, value: unknown) => void kept.set(key, value),
      keys: async () => [...kept.keys()],
      delete: async (key: string) => void kept.delete(key),
    },
    commands: { execute },
    i18n: { t: (_key: string, p: { n: number }) => `State ${p.n}` },
  } as unknown as PluginContext;
  const snapshots = createSnapshots(ctx);
  const first = await snapshots.take('  ');
  project = { ...project, tracks: [] };
  await snapshots.take('Empty');
  expect((await snapshots.list()).map((s) => s.name)).toEqual(['Empty', 'State 1']);
  await snapshots.restore(first);
  expect(execute).toHaveBeenCalledWith('project.restore', { project: { id: 'p', title: 'Song', tracks: [{ name: 'Guitar' }] } });
  await snapshots.rename(first, 'Before');
  await snapshots.remove((await snapshots.list())[0]!.id);
  expect((await snapshots.list()).map((s) => s.name)).toEqual(['Before']);
  await expect(snapshots.restore('x')).rejects.toMatchObject({ code: 'snapshots.notFound' });
  // a song that is gone takes its snapshots with it
  kept.set('project:gone', []);
  execute.mockResolvedValueOnce({ ok: true, value: [] } as never);
  await snapshots.prune();
  expect([...kept.keys()]).toEqual(['project:p']);
});
