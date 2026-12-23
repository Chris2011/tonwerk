import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { createProjectRepo } from '@/project/projectRepo';
import { createProjectSession } from '@/project/projectSession';
import { createProjectHistory, useProjectStore } from '@/project/projectStore';
import { createTrack } from '@/project/schema';
import { TonwerkDb } from '@/shared/storage/db';
import { toasts } from '@/toast/toasts';

let dbs = 0;

/** A browser: its database, the project open last, and who holds which project. */
function browser() {
  const repo = createProjectRepo(new TonwerkDb(`session-${++dbs}`));
  let last: string | undefined;
  const held = new Set<string>();
  /** A tab of it: the app started once. */
  function tab() {
    setActivePinia(createPinia());
    const store = useProjectStore();
    const history = createProjectHistory(store);
    const session = createProjectSession(
      store,
      history,
      repo,
      { get: async () => last, set: async (id) => void (last = id) },
      async (id) => {
        if (held.has(id)) {
          return undefined;
        }
        held.add(id);
        return () => void held.delete(id);
      },
    );
    return { store, history, session };
  }
  return { repo, tab, held };
}

describe('project session', () => {
  beforeEach(() => toasts.splice(0));

  it('names the project begun at the start, never one that was opened or changed', async () => {
    const { tab, repo, held } = browser();
    const { session, store } = tab();
    await session.restore();
    session.nameNew('Neuer Song');
    expect(store.project.title).toBe('Neuer Song');
    await session.save();
    expect(await repo.list()).toEqual([]);
    store.project.title = 'Mine';
    session.nameNew('Neuer Song');
    expect(store.project.title).toBe('Mine');
    await session.save();

    held.clear();
    const second = tab();
    await second.session.restore();
    second.session.nameNew('Neuer Song');
    expect(second.store.project.title).toBe('Mine');
  });

  it('opens the project of last time again – and saves none that nobody changed', async () => {
    const { tab, repo, held } = browser();
    const first = tab();
    await first.session.restore();
    await first.session.save();
    expect(await repo.list()).toEqual([]);
    first.store.project.title = 'My song';
    await first.session.save();

    held.clear(); // the tab is closed
    const second = tab();
    expect(second.store.project.title).not.toBe('My song');
    await second.session.restore();
    expect(second.store.project.title).toBe('My song');
    expect(second.history.canUndo).toBe(false);
  });

  it('a second tab does not touch the project of the first: it begins its own', async () => {
    const { tab, repo } = browser();
    const first = tab();
    await first.session.restore();
    first.store.project.title = 'First';
    await first.session.save();
    const second = tab();
    await second.session.restore();
    expect(second.store.project.id).not.toBe(first.store.project.id);
    await expect(second.session.open(first.store.project.id)).rejects.toMatchObject({ code: 'project.openElsewhere' });
    await expect(second.session.remove(first.store.project.id)).rejects.toMatchObject({ code: 'project.openElsewhere' });
    expect((await repo.list()).map((p) => p.title)).toEqual(['First']);
  });

  it('opens, renames, copies and deletes; the open one is saved before another takes its place', async () => {
    const { tab, held } = browser();
    const { store, session } = tab();
    await session.restore();
    const a = store.project.id;
    store.project.title = 'A';
    const b = await session.create('B'); // saves A
    store.project.tracks.push(createTrack('chords', 'Chords'));
    await session.open(a); // saves B
    expect(store.project.title).toBe('A');
    expect([...held]).toEqual([a]);
    expect(await session.list()).toMatchObject([
      { id: b, title: 'B', open: false },
      { id: a, title: 'A', open: true },
    ]);

    await session.rename(b, 'B2');
    const copy = await session.copy(b);
    expect((await session.list()).map((p) => p.title).sort()).toEqual(['A', 'B2', 'B2 2']);
    await session.remove(copy);
    await session.remove(a); // the open one
    expect((await session.list()).map((p) => p.id)).toEqual([b]);
    expect(store.project.id).not.toBe(a);
    await session.save(); // what was open does not come back
    expect((await session.list()).map((p) => p.id)).toEqual([b]);
    await expect(session.open('gone')).rejects.toMatchObject({ code: 'project.notFound' });
    expect([...held]).toEqual([store.project.id]);
  });

  it('a project that cannot be read is told, left alone, and a new one begins', async () => {
    const { tab, repo, held } = browser();
    const first = tab();
    await first.session.restore();
    first.store.project.title = 'Newer';
    await first.session.save();
    await repo.save({ ...JSON.parse(JSON.stringify(first.store.project)), schema: 99 });
    held.clear();
    const second = tab();
    await second.session.restore();
    expect(toasts.map((t) => t.text)).toEqual(['errors.project.tooNew']);
    expect(second.store.project.id).not.toBe(first.store.project.id);
    expect((await repo.list()).map((p) => p.title)).toEqual(['Newer']);
  });

  it('does not let go of the open project when it cannot be saved', async () => {
    const { tab, repo } = browser();
    const { store, session } = tab();
    await session.restore();
    store.project.title = 'Precious';
    vi.spyOn(repo, 'save').mockRejectedValue(new Error('disk full'));
    await expect(session.create('Next')).rejects.toMatchObject({ code: 'project.notSaved' });
    expect(store.project.title).toBe('Precious');
  });

  it('saves by itself once changes rest; says once when it cannot', async () => {
    const { tab, repo } = browser();
    const { store, session } = tab();
    await session.restore();
    const save = vi.spyOn(repo, 'save').mockResolvedValue();
    vi.useFakeTimers();
    try {
      session.keepSaving();
      for (const title of ['a', 'ab', 'abc']) {
        store.project.title = title;
        await nextTick();
        await vi.advanceTimersByTimeAsync(400);
      }
      expect(save).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1000);
      expect(save).toHaveBeenCalledTimes(1);
      expect(save.mock.calls[0]![0].title).toBe('abc');

      save.mockRejectedValue(new Error('disk full'));
      for (const title of ['x', 'y']) {
        store.project.title = title;
        await nextTick();
        await vi.advanceTimersByTimeAsync(1100);
      }
      expect(toasts.map((t) => t.text)).toEqual(['errors.project.notSaved']);
    } finally {
      vi.useRealTimers();
    }
  });
});
