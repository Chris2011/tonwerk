import { AppError, fail, type Result } from '@/shared/errors';
import type { TonwerkDb } from '@/shared/storage/db';
import { migrateProject } from './schema';
import type { Project } from './types';

/** Saved projects in the `projects` table; loading validates and migrates the stored JSON. */
export function createProjectRepo(db: TonwerkDb) {
  return {
    async save(project: Project): Promise<void> {
      const data = structuredClone(project);
      data.meta.updatedAt = new Date().toISOString();
      await db.projects.put({ id: data.id, title: data.title, updatedAt: data.meta.updatedAt, data });
    },
    async load(id: string): Promise<Result<Project>> {
      const row = await db.projects.get(id);
      if (!row) {
        return fail(new AppError('project.notFound', 'Project not found', { id }));
      }
      return migrateProject(row.data);
    },
    /** Newest first, without the project data. */
    async list(): Promise<{ id: string; title: string; updatedAt: string }[]> {
      const rows = await db.projects.orderBy('updatedAt').reverse().toArray();
      return rows.map(({ id, title, updatedAt }) => ({ id, title, updatedAt }));
    },
    /**
     * Whether any saved project – or what a plugin keeps, a snapshot of one say – mentions this id (of an audio
     * source). Read raw, so one too new to open counts too.
     */
    async mentions(): Promise<(id: string) => boolean> {
      const all = JSON.stringify([
        (await db.projects.toArray()).map((row) => row.data),
        (await db.pluginData.toArray()).map((row) => row.value),
      ]);
      return (id) => all.includes(id);
    },
    async remove(id: string): Promise<void> {
      await db.projects.delete(id);
    },
  };
}
