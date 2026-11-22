import type { AudioEngine } from '@/audio/audioEngine';
import { provideService } from '@/plugin-host/serviceRegistry';
import { AppError } from '@/shared/errors';
import { AudioInput, type MicrophoneInput } from './audioInput';
import { LevelMeter, measureLevel } from './levelMeter';

/** The input service for plugins: `ctx.services.get('input')`. */
export interface InputService {
  input: MicrophoneInput;
  /** A meter on any node, e.g. the input's `source`; dispose it when done. */
  createLevelMeter(source: AudioNode): LevelMeter;
  measureLevel: typeof measureLevel;
}

export type { AcquireOptions, InputChannel, InputDevice, InputHandle, InputPermission, MicrophoneInput } from './audioInput';
export type { Level } from './levelMeter';

declare module '@/plugin-api' {
  interface ServiceMap {
    input: InputService;
  }
}

/**
 * Offers microphone/line-in as a service; nothing opens until a plugin calls `acquire()`. Only plugins with
 * `permissions: ['audio-input']` in their manifest may open it; the others get an input that refuses.
 */
export function startInput(engine: AudioEngine): InputService {
  const input = new AudioInput(engine);
  const service: InputService = {
    input,
    createLevelMeter: (source) => new LevelMeter(engine.context, source),
    measureLevel,
  };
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
              acquire: () =>
                Promise.reject(new AppError('input.notPermitted', 'The plugin did not ask for the microphone', { id: plugin.id })),
            },
          },
  });
  return service;
}
