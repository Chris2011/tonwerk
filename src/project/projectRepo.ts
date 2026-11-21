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
    async remove(id: string): Promise<void> {
      await db.projects.delete(id);
    },
  };
}
