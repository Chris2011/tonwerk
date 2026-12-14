import { AppError, type PluginContext, type Project } from '@/plugin-api';

/** A kept state of a song: all of it, with a name and when it was kept. */
export interface Snapshot {
  id: string;
  name: string;
  at: string;
  project: Project;
}

/** Where the snapshots of a song are kept, in the plugin's storage. */
export const keyOf = (projectId: string) => `project:${projectId}`;

/** The snapshots of the open song, newest first, kept in the plugin's storage – not in the song, so undo stays light. */
export function createSnapshots(ctx: PluginContext) {
  const list = (): Promise<Snapshot[]> => ctx.storage.get<Snapshot[]>(keyOf(ctx.project.get().id), []);
  const store = (all: Snapshot[]) => ctx.storage.set(keyOf(ctx.project.get().id), all);
  async function find(id: string): Promise<{ all: Snapshot[]; snapshot: Snapshot }> {
    const all = await list();
    const snapshot = all.find((s) => s.id === id);
    if (!snapshot) {
      throw new AppError('snapshots.notFound', 'Snapshot not found', { id });
    }
    return { all, snapshot };
  }
  return {
    list,
    /** Keeps the song as it is now; returns the id. */
    async take(name: string): Promise<string> {
      const all = await list();
      const snapshot = {
        id: crypto.randomUUID(),
        name: name.trim() || ctx.i18n.t('snapshots.defaultName', { n: all.length + 1 }),
        at: new Date().toISOString(),
        project: JSON.parse(JSON.stringify(ctx.project.get())) as Project,
      };
      await store([snapshot, ...all]);
      return snapshot.id;
    },
    async restore(id: string): Promise<void> {
      const { snapshot } = await find(id);
      const result = await ctx.commands.execute('project.restore', { project: snapshot.project });
      if (!result.ok) {
        throw result.error;
      }
    },
    async rename(id: string, name: string): Promise<void> {
      const { all, snapshot } = await find(id);
      snapshot.name = name.trim() || snapshot.name;
      await store(all);
    },
    async remove(id: string): Promise<void> {
      const { all } = await find(id);
      await store(all.filter((s) => s.id !== id));
    },
    /** The snapshots of songs that are gone go too – else their recordings would be kept for ever. */
    async prune(): Promise<void> {
      const listed = await ctx.commands.execute<{ id: string }[]>('project.list');
      if (!listed.ok) {
        return;
      }
      const songs = new Set([ctx.project.get().id, ...listed.value.map((p) => p.id)]);
      const gone = (await ctx.storage.keys()).filter((key) => key.startsWith('project:') && !songs.has(key.slice('project:'.length)));
      await Promise.all(gone.map((key) => ctx.storage.delete(key)));
    },
  };
}

export type Snapshots = ReturnType<typeof createSnapshots>;
