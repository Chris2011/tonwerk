import { defineStore } from 'pinia';
import { ref, shallowRef, toRaw } from 'vue';
import { History } from '@/commands/history';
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

/** The open project and its undo history, ready for the command registry. */
export function startProject() {
  const project = useProjectStore();
  return { project, history: createProjectHistory(project) };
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
