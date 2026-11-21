import type { AudioEngine } from '@/audio/audioEngine';
import { provideService } from '@/plugin-host/serviceRegistry';
import { AudioInput } from './audioInput';
import { LevelMeter, measureLevel } from './levelMeter';

/** The input service for plugins: `ctx.services.get('input')`. */
export interface InputService {
  input: AudioInput;
  /** A meter on any node, e.g. the input's `source`; dispose it when done. */
  createLevelMeter(source: AudioNode): LevelMeter;
  measureLevel: typeof measureLevel;
}

export type { InputDevice, InputHandle, InputPermission } from './audioInput';
export type { Level } from './levelMeter';

declare module '@/plugin-api' {
  interface ServiceMap {
    input: InputService;
  }
}

/** Offers microphone/line-in as a service; nothing opens until a plugin calls `acquire()`. */
export function startInput(engine: AudioEngine): InputService {
  const service: InputService = {
    input: new AudioInput(engine),
    createLevelMeter: (source) => new LevelMeter(engine.context, source),
    measureLevel,
  };
  provideService('input', service);
  return service;
}
