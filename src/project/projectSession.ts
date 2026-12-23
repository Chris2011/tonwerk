import { useEventListener, watchDebounced } from '@vueuse/core';
import { toRaw } from 'vue';
import type { History } from '@/commands/history';
import { AppError } from '@/shared/errors';
import { toast } from '@/toast/toasts';
import type { ClaimProject } from './projectLock';
import type { createProjectRepo } from './projectRepo';
import type { ProjectStore } from './projectStore';
import { createProject, newId } from './schema';
import { i18n } from '@/shared/i18n/i18n';
import type { Project } from './types';

/** Saved this long after the last change – and at least this often while changes keep coming (ms). */
const REST_MS = 1000;
const AT_LEAST_MS = 30_000;

/** Remembers which project was open last. */
export interface LastProject {
  get(): Promise<string | undefined>;
  set(id: string): Promise<void>;
}

export interface SavedProject {
  id: string;
  title: string;
  updatedAt: string;
  /** It is the one open now. */
  open: boolean;
}

export type ProjectSession = ReturnType<typeof createProjectSession>;

/**
 * The open project is kept: saved as it changes, open again at the next start, and only ever in one tab. A project
 * nobody changed yet is not saved, so starting the app leaves no empty ones behind.
 */
export function createProjectSession(
  store: ProjectStore,
  history: History<Project>,
  repo: ReturnType<typeof createProjectRepo>,
  last: LastProject,
  claim: ClaimProject,
) {
  const jsonOf = () => JSON.stringify(toRaw(store.project));
  /** The open project as it was saved (or opened, or begun). */
  let saved = jsonOf();
  /** The open project was begun by itself at the start, not opened or asked for. */
  let begun = true;
  let release: () => void = () => {};
  let queue: Promise<unknown> = Promise.resolve();
  /** The last autosave failed: the message came once, the next attempts stay quiet. */
  let failing = false;

  /** Saves the open project if it changed; one save after the other. Throws `project.notSaved`. */
  function save(): Promise<void> {
    const next = queue.then(async () => {
      const json = jsonOf();
      if (json === saved) {
        return;
      }
      const project = JSON.parse(json) as Project;
      try {
        await repo.save(project);
        await last.set(project.id);
      } catch (error) {
        throw new AppError('project.notSaved', `The project could not be saved: ${String(error)}`, { detail: String(error) });
      }
      saved = json;
    });
    queue = next.catch(() => {});
    return next;
  }

  async function autosave(): Promise<void> {
    try {
      await save();
      failing = false;
    } catch (error) {
      if (!failing) {
        toast({ kind: 'error', text: 'errors.project.notSaved', params: (error as AppError).params });
      }
      failing = true;
    }
  }

  /** Puts a project in place of the open one, which must be saved by now. */
  function show(project: Project, letGo: () => void): void {
    release();
    release = letGo;
    begun = false;
    store.project = project;
    history.clear();
    saved = jsonOf();
  }

  async function claimed(id: string): Promise<() => void> {
    const letGo = await claim(id);
    if (!letGo) {
      throw new AppError('project.openElsewhere', 'The project is open in another tab', { id });
    }
    return letGo;
  }

  async function loaded(id: string): Promise<Project> {
    const result = await repo.load(id);
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }

  /** Begins a new project; the open one is saved first. */
  async function create(title: string = i18n.global.t('newSong')): Promise<string> {
    await save();
    const project = createProject(title);
    show(project, await claimed(project.id));
    return project.id;
  }

  return {
    save,
    create,

    /** At the start: the project open last – or, when another tab has it or it cannot be read, a new one. */
    async restore(): Promise<void> {
      const id = await last.get().catch(() => undefined);
      const letGo = id === undefined ? undefined : await claim(id);
      if (id !== undefined && letGo) {
        try {
          show(await loaded(id), letGo);
          return;
        } catch (error) {
          letGo();
          // deleted elsewhere: nothing to tell
          if (!(error instanceof AppError && error.code === 'project.notFound')) {
            toast({ kind: 'error', text: error instanceof AppError ? `errors.${error.code}` : 'errors.project.invalid' });
          }
        }
      }
      release = (await claim(store.project.id)) ?? release;
    },

    /** The name of the project begun at the start, when nothing was done in it yet: no change of its own. */
    nameNew(title: string): void {
      if (begun && jsonOf() === saved) {
        store.project.title = title;
        saved = jsonOf();
      }
    },

    /** Says whether a project uses an audio source: a saved one, or the open one. */
    async uses(): Promise<(id: string) => boolean> {
      const mentioned = await repo.mentions();
      const open = jsonOf();
      return (id) => mentioned(id) || open.includes(id);
    },

    /** Saves by itself from now on: as changes come to rest, and when the app goes to the background. */
    keepSaving(): void {
      watchDebounced(
        () => store.project,
        () => void autosave(),
        { deep: true, debounce: REST_MS, maxWait: AT_LEAST_MS },
      );
      useEventListener(document, 'visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          void autosave();
        }
      });
    },

    /** Every saved project, the one changed last first. */
    async list(): Promise<SavedProject[]> {
      await save();
      return (await repo.list()).map((row) => ({ ...row, open: row.id === store.project.id }));
    },

    async open(id: string): Promise<void> {
      if (id === store.project.id) {
        return;
      }
      await save();
      const letGo = await claimed(id);
      let project;
      try {
        project = await loaded(id);
      } catch (error) {
        letGo();
        throw error;
      }
      show(project, letGo);
      await last.set(id);
    },

    /** Renames a project that is not open (the open one: in the store, with undo). */
    async rename(id: string, title: string): Promise<void> {
      const letGo = await claimed(id);
      try {
        await repo.save({ ...(await loaded(id)), title });
      } finally {
        letGo();
      }
    },

    /** Saves a project from elsewhere (an archive) as a new one, without opening it; gives back its id. */
    async add(project: Project): Promise<string> {
      const now = new Date().toISOString();
      const added = { ...project, id: newId(), meta: { ...project.meta, createdAt: now, updatedAt: now } };
      await repo.save(added);
      return added.id;
    },

    /** Copies a project under another name; gives back the copy's id. */
    async copy(id: string, title?: string): Promise<string> {
      await save();
      const project = await loaded(id);
      const now = new Date().toISOString();
      const copy = { ...project, id: newId(), title: title ?? `${project.title} 2`, meta: { ...project.meta, createdAt: now } };
      await repo.save(copy);
      return copy.id;
    },

    /** Deletes a project for good; instead of the open one a new one begins. */
    async remove(id: string): Promise<void> {
      if (id === store.project.id) {
        await queue;
        const project = createProject(i18n.global.t('newSong'));
        show(project, await claimed(project.id));
        await repo.remove(id);
        return;
      }
      const letGo = await claimed(id);
      try {
        await loaded(id);
        await repo.remove(id);
      } finally {
        letGo();
      }
    },
  };
}
