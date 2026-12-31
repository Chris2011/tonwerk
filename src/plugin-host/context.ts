import type { Router, RouteRecordRaw } from 'vue-router';
import type { DeepReadonly } from 'vue';
import type { CommandRegistry, CommandSpec, JsonSchema } from '@/commands/registry';
import { toDisposable, type Disposable } from '@/shared/events';
import type { Project } from '@/project/types';
import type { PluginStorage } from './pluginStorage';
import { glossary, registerTerm, type GlossaryEntry } from '@/glossary/glossary';
import { faq, registerFaq, type FaqEntry } from '@/help/faq';
import { helpDocs } from '@/help/helpDocs';
import { searchHelp, type HelpDoc } from '@/help/helpSearch';
import { registerTour, type Tour } from '@/tours/tours';

/** A guide (a how-to): a tour with a name and no page of its own. */
export type Guide = Required<Pick<Tour, 'id' | 'title' | 'steps'>>;
import { registerCornerItem, type CornerItem } from '@/shell/cornerItems';
import { registerHeaderItem, type HeaderItem } from '@/shell/headerItems';
import { registerHomeStart, type HomeStart } from '@/home/homeStarts';
import { registerHomeTile, type HomeTile } from '@/home/homeTiles';
import { registerSettingsSection, type SettingsSection } from '@/settings/settingsSections';
import { toast, toastShown, type Toast } from '@/toast/toasts';
import { i18n, tr } from '@/shared/i18n/i18n';
import type { PluginManifest } from './host';
import { getService, provideService, type ProvideOptions, type ServiceId, type ServiceMap } from './serviceRegistry';

/** Plugin API version. Raise it on breaking changes to PluginContext. */
export const API_VERSION = 1;

export interface PluginRoute {
  /** Must start with `/<plugin-id>`. */
  path: string;
  component: RouteRecordRaw['component'];
  /** Passed to the view as props, e.g. `{ ctx }` so the view can use the plugin context. */
  props?: Record<string, unknown>;
  meta?: Record<string, unknown>;
}

/** Everything a plugin may touch. Registrations are undone automatically on deactivation. */
/** A command as plugins see it in `ctx.commands.list()`: what the palette and the remote API need. */
export interface CommandInfo {
  id: string;
  title: string;
  category?: string;
  description?: string;
  params?: JsonSchema;
  /** Offered over the remote API. */
  remote: boolean;
  /** Only reads, changes nothing. */
  readOnly: boolean;
  /** Changes the open project, as an undo step. */
  undoable: boolean;
  /** Can run now. */
  enabled: boolean;
}

export interface PluginContext {
  manifest: PluginManifest;
  commands: {
    register<P, R>(spec: CommandSpec<P, R>): Disposable;
    execute: CommandRegistry['execute'];
    /** Every registered command: id, title (i18n key), category and whether it can run now. */
    list(): CommandInfo[];
  };
  ui: {
    registerHomeTile(tile: Omit<HomeTile, 'pluginId'>): Disposable;
    /** Offers the next thing to do for the big card on top of the home page ("Start here", "Continue"). */
    registerHomeStart(start: Omit<HomeStart, 'pluginId'>): Disposable;
    registerRoute(route: PluginRoute): Disposable;
    /** Adds a section to the settings page; the component gets `props`. */
    registerSettingsSection(section: Omit<SettingsSection, 'pluginId'>): Disposable;
    /** Adds a compact control to the header (desktop width only, so also offer it in the settings). */
    registerHeaderItem(item: Omit<HeaderItem, 'pluginId'>): Disposable;
    /** Adds something small to the bottom-right corner of every page (above the dock on phones), e.g. a guide. */
    registerCornerItem(item: Omit<CornerItem, 'pluginId'>): Disposable;
    /** Opens a page; called during `activate` it waits until the app has opened its first page. */
    navigate(path: string): Promise<void>;
    toast(t: Omit<Toast, 'id'> & { timeoutMs?: number }): void;
    /** Called for every toast shown, from any part of the app (e.g. errors, to explain them on request). */
    onToast(listener: (toast: Toast) => void): Disposable;
    /** The page that is open, reactive: its path and the plugin it belongs to (none for core pages). */
    page(): { path: string; pluginId?: string };
  };
  glossary: {
    registerTerm(term: GlossaryEntry): Disposable;
    /** All terms from all plugins, reactive (use it inside `computed`). */
    all(): GlossaryEntry[];
  };
  help: {
    /** Adds a question and its answer to the FAQ; it goes away with the plugin. Keys below the plugin id. */
    registerFaq(entry: Omit<FaqEntry, 'pluginId' | 'pluginName'>): Disposable;
    /** All FAQ entries from all plugins, reactive (use it inside `computed`). */
    faq(): FaqEntry[];
    /**
     * Adds a guide (a how-to): a named tour whose steps point at controls, on their pages (`route`); listed in the help,
     * never started by itself. It goes away with the plugin.
     */
    registerGuide(guide: Guide): Disposable;
    /**
     * The help's best answers to a question in plain words – FAQ, glossary, guides, tours, commands – translated, best
     * first (the help search without AI; e.g. as sources for an AI answer).
     */
    search(question: string, limit?: number): HelpDoc[];
  };
  i18n: {
    /** Merges messages for one locale; keys should live below the plugin id. */
    registerMessages(locale: string, messages: Record<string, unknown>): void;
    t(key: string, params?: Record<string, unknown>): string;
    /** Current UI language, reactive. */
    locale(): string;
    /** Switches the UI language (also `lang` on <html>). Missing texts fall back to English. */
    setLocale(locale: string): void;
  };
  project: {
    get(): DeepReadonly<Project>;
  };
  /**
   * Services from core features and other plugins (`theory`, later `audio`, `input` …). Each provider
   * declares its entry in `ServiceMap` itself, so new services never change this API.
   */
  services: {
    /** Throws `service.missing` when nobody provides it; list the provider plugin in `dependsOn`. */
    get<K extends ServiceId>(id: K): ServiceMap[K];
    /**
     * Offers a service to other plugins; withdrawn when this plugin is switched off. `forPlugin` gives each user
     * its own view, e.g. registrations that go away when that user is switched off.
     */
    provide<K extends ServiceId>(id: K, service: ServiceMap[K], options?: ProvideOptions<K>): Disposable;
  };
  storage: PluginStorage;
  log: Pick<Console, 'info' | 'warn' | 'error'>;
}

export interface ContextDeps {
  commands: CommandRegistry;
  router: Router;
  getProject(): Project;
  storageFor(pluginId: string): PluginStorage;
}

export function createPluginContext(deps: ContextDeps, manifest: PluginManifest, track: <D extends Disposable>(d: D) => D): PluginContext {
  const prefix = `[${manifest.id}]`;
  return {
    manifest,
    commands: {
      register: (spec) => track(deps.commands.register(spec)),
      execute: (id, params) => deps.commands.execute(id, params),
      list: () =>
        deps.commands.list().map(({ id, title, category, description, params, remote, readOnly, undoable }) => ({
          id,
          title,
          category,
          description,
          params,
          remote: remote ?? true,
          readOnly: readOnly ?? false,
          undoable: undoable ?? false,
          enabled: deps.commands.isEnabled(id),
        })),
    },
    ui: {
      registerHomeTile: (tile) => track(registerHomeTile({ ...tile, id: `${manifest.id}.${tile.id}`, pluginId: manifest.id })),
      registerHomeStart: (start) => track(registerHomeStart({ ...start, id: `${manifest.id}.${start.id}`, pluginId: manifest.id })),
      registerRoute: (route) => {
        if (route.path !== `/${manifest.id}` && !route.path.startsWith(`/${manifest.id}/`)) {
          throw new Error(`Route "${route.path}" must start with /${manifest.id}`);
        }
        const remove = deps.router.addRoute({
          path: route.path,
          name: `${manifest.id}:${route.path}`,
          component: route.component,
          props: route.props ?? false,
          meta: { ...route.meta, pluginId: manifest.id },
        } as RouteRecordRaw);
        return track(toDisposable(remove));
      },
      registerSettingsSection: (section) =>
        track(registerSettingsSection({ ...section, id: `${manifest.id}.${section.id}`, pluginId: manifest.id })),
      registerHeaderItem: (item) => track(registerHeaderItem({ ...item, id: `${manifest.id}.${item.id}`, pluginId: manifest.id })),
      registerCornerItem: (item) => track(registerCornerItem({ ...item, id: `${manifest.id}.${item.id}`, pluginId: manifest.id })),
      navigate: async (path) => {
        // From `activate` too (e.g. a first-run assistant): after the first navigation, or that one would win.
        await deps.router.isReady();
        await deps.router.push(path);
      },
      toast,
      onToast: (listener) => track(toastShown.on(listener)),
      page: () => {
        const { path, meta } = deps.router.currentRoute.value;
        return { path, pluginId: meta.pluginId as string | undefined };
      },
    },
    glossary: {
      registerTerm: (term) => track(registerTerm(term)),
      all: () => [...glossary.values()],
    },
    help: {
      registerFaq: (entry) => track(registerFaq({ ...entry, pluginId: manifest.id, pluginName: manifest.name })),
      faq: () => [...faq.values()],
      registerGuide: (guide) => track(registerTour(guide)),
      search: (question, limit) => searchHelp(question, helpDocs(deps.commands), limit),
    },
    i18n: {
      registerMessages: (locale, messages) => i18n.global.mergeLocaleMessage(locale, messages),
      t: tr,
      locale: () => i18n.global.locale.value,
      setLocale: (locale) => {
        // The message schema is typed for 'en'; other locales come from plugins at runtime.
        (i18n.global.locale as unknown as { value: string }).value = locale;
        document.documentElement.lang = locale;
      },
    },
    project: {
      get: () => deps.getProject() as DeepReadonly<Project>,
    },
    services: {
      get: (id) => getService(id, manifest, track),
      provide: (id, service, options) => track(provideService(id, service, options)),
    },
    storage: deps.storageFor(manifest.id),
    log: {
      info: (...a: unknown[]) => console.info(prefix, ...a),
      warn: (...a: unknown[]) => console.warn(prefix, ...a),
      error: (...a: unknown[]) => console.error(prefix, ...a),
    },
  };
}
