import { provideService } from '@/plugin-host/serviceRegistry';
import type { Disposable } from '@/shared/events';
import { EffectRegistry, type EffectType } from './effects';

/** Effects for plugins: `ctx.services.get('effects')`. What a plugin registers goes away with it. */
export interface EffectsService {
  register(type: EffectType): Disposable;
  list(): EffectType[];
}

export type { AutomatedParam, Effect, EffectParam, EffectPreset, EffectType } from './effects';

declare module '@/plugin-api' {
  interface ServiceMap {
    effects: EffectsService;
  }
}

/** The register of effects, offered as a service. */
export function startEffects(): EffectRegistry {
  const registry = new EffectRegistry();
  provideService(
    'effects',
    { register: (type) => registry.register(type), list: () => registry.list() },
    { forPlugin: (_plugin, track) => ({ register: (type) => track(registry.register(type)), list: () => registry.list() }) },
  );
  return registry;
}
