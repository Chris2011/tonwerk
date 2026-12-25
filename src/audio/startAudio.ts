import { provideService } from '@/plugin-host/serviceRegistry';
import { createProject } from '@/project/schema';
import { timelineOf } from '@/project/timeline';
import { AudioEngine } from './audioEngine';
import { createAudioFiles, type AudioFiles } from './audioFiles';
import { Metronome } from './metronome';
import { createAudioStore, type AudioStore } from './store/audioStore';
import { opfsFiles } from './store/opfsFiles';
import { SongTransport } from './songTransport';
import { Transport } from './transport';

/** The audio service for plugins: `ctx.services.get('audio')`. */
export interface AudioService {
  engine: AudioEngine;
  /** Free-running beats at a tempo: the metronome's. */
  transport: Transport;
  /** The clock of the open project. Starting one of the two stops the other. */
  song: SongTransport;
  metronome: Metronome;
  /** Recordings and imported audio, kept on the device. */
  store: AudioStore;
  /** Reads audio files; plugins add what the browser cannot. */
  files: AudioFiles;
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
  const song = new SongTransport(() => engine.context.currentTime, timelineOf(createProject()));
  const metronome = new Metronome(engine, transport, song);
  song.changed.on(() => {
    if (song.playing) {
      transport.stop();
    }
  });
  transport.running.on((running) => {
    if (running) {
      song.stop();
    }
  });
  engine.unlockOnGesture(window);
  const service = { engine, transport, song, metronome, store: createAudioStore(opfsFiles()), files: createAudioFiles() };
  provideService('audio', service, {
    // a plugin's reader goes with the plugin
    forPlugin: (_plugin, track) => ({
      ...service,
      files: { ...service.files, register: (reader) => track(service.files.register(reader)) },
    }),
  });
  return service;
}
