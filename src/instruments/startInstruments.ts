import { provideService } from '@/plugin-host/serviceRegistry';
import { InstrumentRegistry, type InstrumentType } from './instruments';
import type { InstrumentRef } from '@/project/types';
import type { Disposable } from '@/shared/events';

/** Instruments for plugins: `ctx.services.get('instruments')`. What a plugin registers goes away with it. */
export interface InstrumentsService {
  register(type: InstrumentType): Disposable;
  /** Sounds for all General MIDI programs of imported files, made when asked for; not in the list. */
  registerPrograms(typeOf: (program: number) => InstrumentType): Disposable;
  list(): InstrumentType[];
  /** What plays a track: the instrument it names, or one that fits. */
  forTrack(ref: InstrumentRef): InstrumentType | undefined;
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
    {
      register: (type) => registry.register(type),
      registerPrograms: (typeOf) => registry.registerPrograms(typeOf),
      list: () => registry.list(),
      forTrack: (ref) => registry.forTrack(ref),
    },
    {
      forPlugin: (_plugin, track) => ({
        register: (type) => track(registry.register(type)),
        registerPrograms: (typeOf) => track(registry.registerPrograms(typeOf)),
        list: () => registry.list(),
        forTrack: (ref) => registry.forTrack(ref),
      }),
    },
  );
  return registry;
}
