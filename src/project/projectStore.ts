import { defineStore } from 'pinia';
import { ref, shallowRef, toRaw } from 'vue';
import { History } from '@/commands/history';
import type { TonwerkDb } from '@/shared/storage/db';
import { claimProject } from './projectLock';
import { createProjectRepo } from './projectRepo';
import { createProjectSession, type LastProject } from './projectSession';
import { createProject } from './schema';
import type { Project } from './types';

/** The open project plus the undo state the UI shows. */
export const useProjectStore = defineStore('project', () => {
  const project = ref<Project>(createProject());
  const canUndo = shallowRef(false);
  const canRedo = shallowRef(false);
  const undoLabel = shallowRef<string>();
  const redoLabel = shallowRef<string>();
  return { project, canUndo, canRedo, undoLabel, redoLabel };
});

export type ProjectStore = ReturnType<typeof useProjectStore>;

/** The project open last (or a new one), kept from now on, and its undo history – ready for the command registry. */
export async function startProject(db: TonwerkDb, last: LastProject) {
  const project = useProjectStore();
  const history = createProjectHistory(project);
  const session = createProjectSession(project, history, createProjectRepo(db), last, claimProject);
  await session.restore();
  session.keepSaving();
  return { project, history, session };
}

/** Snapshot undo history over the project; keeps the store's undo state in sync. */
export function createProjectHistory(store: ProjectStore): History<Project> {
  const history = new History<Project>(
    () => toRaw(store.project),
    (p) => {
      store.project = p;
    },
  );
  history.changed.on(() => {
    store.canUndo = history.canUndo;
    store.canRedo = history.canRedo;
    store.undoLabel = history.undoLabel;
    store.redoLabel = history.redoLabel;
  });
  return history;
}
