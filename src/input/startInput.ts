import { defineAsyncComponent } from 'vue';
import type { AudioEngine } from '@/audio/audioEngine';
import { registerSettingsSection } from '@/settings/settingsSections';
import { provideService } from '@/plugin-host/serviceRegistry';
import { AppError } from '@/shared/errors';
import { toDisposable, type Disposable } from '@/shared/events';
import { AudioInput, type MicrophoneInput } from './audioInput';
import { probeLatency } from './latencyProbe';
import { MidiInput, type MidiInputApi } from './midiInput';
// Vite query import (the bundled worklet's URL); the linter cannot resolve it.
// oxlint-disable-next-line import/default
import recorderUrl from './recorder.worklet.ts?worker&url';
import { LevelMeter, measureLevel } from './levelMeter';
import { tapNode, type TapBlock } from './tap';

/** The input service for plugins: `ctx.services.get('input')`. */
export interface InputService {
  input: MicrophoneInput;
  /** A meter on any node, e.g. the input's `source`; dispose it when done. */
  createLevelMeter(source: AudioNode): LevelMeter;
  measureLevel: typeof measureLevel;
  /** Every sample of a node (the input's `source`) with its place on the audio clock, until disposed: for recording. */
  tap(source: AudioNode, onBlock: (block: TapBlock) => void): Promise<Disposable>;
  /** MIDI keyboards and pads (Web MIDI; not in Safari/iPad – offer the on-screen keyboard there). */
  midi: MidiInputApi;
  /** Round trip speaker → microphone, for judging timing fairly. */
  latency: {
    /** Measures it now (call from a click) and keeps the result. Throws `input.latencyNotHeard`. */
    measure(): Promise<number>;
    /** The last measured value in ms, or null before the first measurement. */
    ms(): number | null;
  };
}

export type { AcquireOptions, InputChannel, InputDevice, InputHandle, InputPermission, MicrophoneInput } from './audioInput';
export type { MidiDevice, MidiInputApi, NoteEvent } from './midiInput';
export type { Level } from './levelMeter';
export type { TapBlock } from './tap';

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
 * `permissions: ['audio-input']` in their manifest may open it, only plugins with `'midi'` may connect MIDI; the others
 * get a view that refuses. Adds the latency measurement to the settings page.
 */
export function startInput(engine: AudioEngine, latencyStore: LatencyStore): InputService {
  const input = new AudioInput(engine);
  const midi = new MidiInput();
  const service: InputService = {
    input,
    createLevelMeter: (source) => new LevelMeter(engine.context, source),
    measureLevel,
    tap: (source, onBlock) => tapNode(source, recorderUrl, onBlock),
    midi,
    latency: {
      measure: async () => {
        const ms = await probeLatency(engine, input, recorderUrl);
        latencyStore.set(ms);
        return ms;
      },
      ms: () => latencyStore.get(),
    },
  };
  const refuse = (code: string, plugin: { id: string }) =>
    Promise.reject(new AppError(code, 'The plugin did not ask for this input', { id: plugin.id }));
  provideService('input', service, {
    forPlugin: (plugin) => {
      const may = (permission: 'audio-input' | 'midi') => plugin.permissions?.includes(permission) ?? false;
      return {
        ...service,
        input: may('audio-input')
          ? input
          : {
              get open() {
                return input.open;
              },
              permission: () => input.permission(),
              listDevices: () => input.listDevices(),
              onDevicesChanged: (listener) => input.onDevicesChanged(listener),
              acquire: () => refuse('input.notPermitted', plugin),
            },
        latency: may('audio-input') ? service.latency : { measure: () => refuse('input.notPermitted', plugin), ms: service.latency.ms },
        midi: may('midi')
          ? midi
          : {
              supported: () => midi.supported(),
              connect: () => refuse('input.midiNotPermitted', plugin),
              devices: () => [],
              // No permission, no notes.
              onNote: () => toDisposable(() => undefined),
              onDevicesChanged: (listener) => midi.onDevicesChanged(listener),
            },
      };
    },
  });
  registerSettingsSection({ id: 'input.latency', order: 50, component: defineAsyncComponent(() => import('./LatencySetting.vue')) });
  return service;
}
