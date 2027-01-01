import { createPinia } from 'pinia';
import { createApp, ref, type Component } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { startAnalysis } from '@/analysis/startAnalysis';
import { registerFormatCommands } from '@/formats/formatCommands';
import { startFormats } from '@/formats/startFormats';
import { startAudio } from '@/audio/startAudio';
import { registerInputCommands } from '@/input/inputCommands';
import { startInput } from '@/input/startInput';
import { createCommandRunner } from '@/commands/commandRunner';
import { installKeybindings } from '@/commands/keybindings';
import { CommandRegistry } from '@/commands/registry';
import { registerHelpCommands } from '@/help/helpCommands';
import { registerHomeCommands } from '@/home/homeCommands';
import { registerPaletteCommands } from '@/palette/paletteCommands';
import { startEffects } from '@/effects/startEffects';
import { startInstruments } from '@/instruments/startInstruments';
import { registerPlayerCommands } from '@/player/playerCommands';
import { startPlayer } from '@/player/startPlayer';
import type { PluginContext } from '@/plugin-host/context';
import type { Plugin } from '@/plugin-host/host';
import { startPlugins } from '@/plugin-host/pluginManager';
import { registerClipCommands } from '@/project/clipCommands';
import { registerNoteEffectCommands } from '@/noteEffects/noteEffectCommands';
import { startNoteEffects } from '@/noteEffects/startNoteEffects';
import { registerChordCommands } from '@/project/chordCommands';
import { registerSectionCommands } from '@/project/sectionCommands';
import { registerTabCommands } from '@/project/tabCommands';
import { registerTimeCommands } from '@/project/timeCommands';
import { registerFollowTempo } from '@/player/followTempo';
import { registerProjectCommands } from '@/project/projectCommands';
import { startProject } from '@/project/projectStore';
import { startPwa } from '@/pwa/startPwa';
import { createSettingsRepo } from '@/settings/settingsRepo';
import { registerSettingsCommands } from '@/settings/settingsCommands';
import { startSettings } from '@/settings/startSettings';
import { i18n } from '@/shared/i18n/i18n';
import { showNote } from '@/theory/showNote';
import { startTheory } from '@/theory/startTheory';
import { NOTE_TEXT } from '@/shared/ui';
import { startTours } from '@/tours/startTours';
import { TonwerkDb } from '@/shared/storage/db';
import { setServices, type Services } from './services';

export interface StartOptions {
  root: Component;
  routes: Parameters<typeof createRouter>[0]['routes'];
  plugins: Plugin<PluginContext>[];
  mount?: string | Element;
}

/**
 * Only wires the features together and mounts the app. Each feature sets itself up (settings, project,
 * plugins …); logic does not belong here.
 */
export async function startApp(options: StartOptions): Promise<Services> {
  const app = createApp(options.root);
  app.use(createPinia());
  app.use(i18n);
  app.provide(NOTE_TEXT, showNote);
  const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes: options.routes,
    // A new page opens at its top, "back" where you left it; a page with anchors scrolls to them itself (the FAQ).
    scrollBehavior: (to, from, saved) => saved ?? (to.hash || to.path === from.path ? false : { top: 0 }),
  });
  const db = new TonwerkDb();

  startTheory();
  startFormats();
  const audio = startAudio();
  startAnalysis(audio.engine);
  const settings = await startSettings(db);
  const input = startInput(audio.engine, { get: () => settings.latencyMs, set: (ms) => (settings.latencyMs = ms) });
  const kept = createSettingsRepo(db);
  const { project, history, session } = await startProject(db, {
    get: () => kept.get<string | undefined>('lastProject', undefined),
    set: (id) => kept.set('lastProject', id),
  });
  const commands = new CommandRegistry((label, fn, merge) => history.transact(label, fn, merge));
  const paletteOpen = ref(false);
  const helpOpen = ref(false);
  const tours = startTours(router, settings);

  registerProjectCommands(commands, project, history, session);
  registerClipCommands(commands, project, (id) => audio.store.info(id));
  registerTabCommands(commands, project);
  registerTimeCommands(commands, project, (id) => audio.store.info(id));
  registerSectionCommands(commands, project);
  registerChordCommands(commands, project);
  registerFormatCommands(commands, project);
  registerNoteEffectCommands(commands, project);
  registerFollowTempo(commands, project, audio.store);
  registerPlayerCommands(commands, startPlayer(audio, project, startInstruments(), startEffects(), startNoteEffects()), audio.song);
  registerPaletteCommands(commands, paletteOpen);
  registerHelpCommands(commands, helpOpen);
  registerInputCommands(commands, input);
  registerHomeCommands(commands, router);
  registerSettingsCommands(commands, router, settings);
  startPwa(commands);

  // Before app.use(router): plugins add routes that the first URL may need.
  const plugins = await startPlugins({ plugins: options.plugins, commands, router, db, settings, getProject: () => project.project });

  // the language is known only now
  session.nameNew(i18n.global.t('newSong'));

  const services: Services = {
    app,
    router,
    commands,
    history,
    plugins,
    db,
    paletteOpen,
    helpOpen,
    tours,
    run: createCommandRunner(commands),
  };
  setServices(services);
  app.use(router);
  installKeybindings(commands);
  await router.isReady();
  app.mount(options.mount ?? '#app');
  // once the app is up, and without a word when it fails: it comes round again at the next start
  void session
    .uses()
    .then((isUsed) => audio.store.clean(isUsed))
    .catch(() => {});
  return services;
}
