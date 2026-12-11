import { provideService } from '@/plugin-host/serviceRegistry';
import { InstrumentRegistry, type InstrumentType } from './instruments';
import type { Disposable } from '@/shared/events';

/** Instruments for plugins: `ctx.services.get('instruments')`. What a plugin registers goes away with it. */
export interface InstrumentsService {
  register(type: InstrumentType): Disposable;
  list(): InstrumentType[];
}

export type { Instrument, InstrumentType, NoteToPlay } from './instruments';

declare module '@/plugin-api' {
  interface ServiceMap {
    instruments: InstrumentsService;
  }
}

/** The register of instruments, offered as a service. */
export function startInstruments(): InstrumentRegistry {
  const registry = new InstrumentRegistry();
  provideService(
    'instruments',
    { register: (type) => registry.register(type), list: () => registry.list() },
    { forPlugin: (_plugin, track) => ({ register: (type) => track(registry.register(type)), list: () => registry.list() }) },
  );
  return registry;
}
