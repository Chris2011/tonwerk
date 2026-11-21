import { provideService } from '@/plugin-host/serviceRegistry';
import { AudioEngine } from './audioEngine';
import { Metronome } from './metronome';
import { Transport } from './transport';

/** The audio service for plugins: `ctx.services.get('audio')`. */
export interface AudioService {
  engine: AudioEngine;
  transport: Transport;
  metronome: Metronome;
}

declare module '@/plugin-api' {
  interface ServiceMap {
    audio: AudioService;
  }
}

/** Sets up audio and offers it as a service; the context itself is created on first use. */
export function startAudio(): AudioService {
  const engine = new AudioEngine();
  const transport = new Transport(() => engine.context.currentTime);
  const metronome = new Metronome(engine, transport);
  engine.unlockOnGesture(window);
  const service = { engine, transport, metronome };
  provideService('audio', service);
  return service;
}
