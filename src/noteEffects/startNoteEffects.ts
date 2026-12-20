import { provideService } from '@/plugin-host/serviceRegistry';
import type { Disposable } from '@/shared/events';
import { NoteEffectRegistry, type NoteEffectType } from './noteEffects';

/** Note effects for plugins: `ctx.services.get('noteEffects')`. What a plugin registers goes away with it. */
export interface NoteEffectsService {
  register(type: NoteEffectType): Disposable;
  list(): NoteEffectType[];
}

declare module '@/plugin-api' {
  interface ServiceMap {
    noteEffects: NoteEffectsService;
  }
}

/** The register of note effects, offered as a service. */
export function startNoteEffects(): NoteEffectRegistry {
  const registry = new NoteEffectRegistry();
  provideService(
    'noteEffects',
    { register: (type) => registry.register(type), list: () => registry.list() },
    { forPlugin: (_plugin, track) => ({ register: (type) => track(registry.register(type)), list: () => registry.list() }) },
  );
  return registry;
}
