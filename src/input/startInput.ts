import { defineAsyncComponent } from 'vue';
import type { AudioEngine } from '@/audio/audioEngine';
import { registerSettingsSection } from '@/settings/settingsSections';
import { provideService } from '@/plugin-host/serviceRegistry';
import { AppError } from '@/shared/errors';
import { AudioInput, type MicrophoneInput } from './audioInput';
import { probeLatency } from './latencyProbe';
// Vite query import (the bundled worklet's URL); the linter cannot resolve it.
// oxlint-disable-next-line import/default
import recorderUrl from './recorder.worklet.ts?worker&url';
import { LevelMeter, measureLevel } from './levelMeter';

/** The input service for plugins: `ctx.services.get('input')`. */
export interface InputService {
  input: MicrophoneInput;
  /** A meter on any node, e.g. the input's `source`; dispose it when done. */
  createLevelMeter(source: AudioNode): LevelMeter;
  measureLevel: typeof measureLevel;
  /** Round trip speaker → microphone, for judging timing fairly. */
  latency: {
    /** Measures it now (call from a click) and keeps the result. Throws `input.latencyNotHeard`. */
    measure(): Promise<number>;
    /** The last measured value in ms, or null before the first measurement. */
    ms(): number | null;
  };
}

export type { AcquireOptions, InputChannel, InputDevice, InputHandle, InputPermission, MicrophoneInput } from './audioInput';
export type { Level } from './levelMeter';

declare module '@/plugin-api' {
  interface ServiceMap {
    input: InputService;
  }
}

/** Where the measured latency is kept (the settings). */
export interface LatencyStore {
  get(): number | null;
  set(ms: number): void;
}

/**
 * Offers microphone/line-in as a service; nothing opens until a plugin calls `acquire()`. Only plugins with
 * `permissions: ['audio-input']` in their manifest may open it; the others get an input that refuses. Adds the
 * latency measurement to the settings page.
 */
export function startInput(engine: AudioEngine, latencyStore: LatencyStore): InputService {
  const input = new AudioInput(engine);
  const service: InputService = {
    input,
    createLevelMeter: (source) => new LevelMeter(engine.context, source),
    measureLevel,
    latency: {
      measure: async () => {
        const ms = await probeLatency(engine, input, recorderUrl);
        latencyStore.set(ms);
        return ms;
      },
      ms: () => latencyStore.get(),
    },
  };
  const refuse = (plugin: { id: string }) =>
    Promise.reject(new AppError('input.notPermitted', 'The plugin did not ask for the microphone', { id: plugin.id }));
  provideService('input', service, {
    forPlugin: (plugin) =>
      plugin.permissions?.includes('audio-input')
        ? service
        : {
            ...service,
            input: {
              permission: () => input.permission(),
              listDevices: () => input.listDevices(),
              onDevicesChanged: (listener) => input.onDevicesChanged(listener),
              acquire: () => refuse(plugin),
            },
            latency: { measure: () => refuse(plugin), ms: service.latency.ms },
          },
  });
  registerSettingsSection({ id: 'input.latency', order: 50, component: defineAsyncComponent(() => import('./LatencySetting.vue')) });
  return service;
}
