import { API_VERSION, type Disposable, type Plugin } from '@/plugin-api';
import { createAdapters, type PlayAdapter } from './adapters';
import de from './i18n/de.json';
import en from './i18n/en.json';

export type { AdapterSession, PlayAdapter, PlayedInput } from './adapters';
export type { Drum } from './engine/targets';

/** Play-along for other plugins: `ctx.services.get('playAlong')` – adapters register here (ADR-005). */
export interface PlayAlongService {
  /** Adds an instrument adapter; it goes away with the plugin that brought it. */
  registerAdapter(adapter: PlayAdapter): Disposable;
  adapters(): readonly PlayAdapter[];
}

declare module '@/plugin-api' {
  interface ServiceMap {
    playAlong: PlayAlongService;
  }
}

/**
 * Play-along for every instrument (MASTERPLAN 7.5, ADR-005): the engine turns a song's tracks into targets in song
 * time and judges what instrument adapters report – hit (early or late), wrong, missed – and scores a run. The view
 * comes next; until then its tile says it is coming.
 */
export const playAlongPlugin: Plugin = {
  manifest: {
    id: 'play-along',
    name: 'play-along.name',
    description: 'play-along.description',
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const adapters = createAdapters();
    const service: PlayAlongService = { registerAdapter: adapters.register, adapters: () => adapters.list };
    ctx.services.provide('playAlong', service, {
      // a plugin's adapters are withdrawn with the plugin
      forPlugin: (_plugin, track) => ({ ...service, registerAdapter: (adapter) => track(adapters.register(adapter)) }),
    });
    ctx.ui.registerHomeTile({
      id: 'open',
      icon: '🎮',
      color: '#e5484d',
      order: 50,
      title: 'play-along.name',
      description: 'play-along.tile',
      comingSoon: { phase: '5' },
    });
  },
};
