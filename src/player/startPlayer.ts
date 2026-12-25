import { toRaw, watch } from 'vue';
import type { AudioService } from '@/audio/startAudio';
import type { ProjectStore } from '@/project/projectStore';
import type { Project } from '@/project/types';
import { AppError } from '@/shared/errors';
import { toast } from '@/toast/toasts';
import { provideService } from '@/plugin-host/serviceRegistry';
import type { Effect, EffectRegistry } from '@/effects/effects';
import type { NoteEffectRegistry } from '@/noteEffects/noteEffects';
import type { Instrument, InstrumentRegistry } from '@/instruments/instruments';
import { ProjectPlayer } from './projectPlayer';
import type { Listening } from './listening';
import { renderProject } from './render';

/** The player for plugins: `ctx.services.get('player')`. */
export interface PlayerService {
  /**
   * The open project played into a buffer (stereo, at the project's sample rate): the mix, or one track with `trackId`.
   * Throws `export.empty`, or `audio.notFound` when a recording is missing.
   */
  render(options?: { trackId?: string; masterInserts?: Project['masterInserts'] }): Promise<AudioBuffer>;
  /** A note on a track's instrument, now (live, from a keyboard); gives back how to let go of it. */
  hold(trackId: string, pitch: number, velocity: number): () => void;
  /** Listens to a sound live through a track's channel (effects, fader); gives back how to stop. */
  monitor(trackId: string, source: AudioNode): () => void;
  /** What plays a track now: its instrument, or the effect in the slot `insertId` (track `master` for the whole mix). */
  made(trackId: string, insertId?: string): Instrument | Effect | undefined;
  /** How loud each track is now – its highest sample after the fader, 0 … 1 – and `master`. */
  meters(): Map<string, number>;
  /** How the mix is heard now (dim, mono, a track alone) – reactive; changed with the command `listen.set`. */
  listening(): Readonly<Listening>;
}

declare module '@/plugin-api' {
  interface ServiceMap {
    player: PlayerService;
  }
}

/** The player of the open project: follows every change of it, undo and remote control included. */
export function startPlayer(
  { engine, song, store }: AudioService,
  project: ProjectStore,
  instruments: InstrumentRegistry,
  effects: EffectRegistry,
  noteEffects: NoteEffectRegistry,
): ProjectPlayer {
  const player = new ProjectPlayer({
    engine,
    instruments,
    effects,
    noteEffects,
    song,
    store,
    freeze: {
      remove: (id) => store.remove(id),
      async render(one) {
        const { sampleRate } = engine.context;
        const buffer = await renderProject(one, store, sampleRate, undefined, instruments, effects, one.masterInserts, noteEffects);
        const writer = await store.create({ sampleRate, channels: buffer.numberOfChannels });
        writer.write(Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c)));
        const { id, frames } = await writer.finish();
        if (frames < buffer.length) {
          await store.remove(id);
          throw new AppError('audio.noStorage', 'No room for the whole track');
        }
        return { id, frames };
      },
    },
    onError: (error) =>
      error instanceof AppError
        ? toast({ kind: 'error', text: `errors.${error.code}`, params: error.params })
        : toast({ kind: 'error', text: 'errors.audio.notFound' }),
  });
  watch(
    () => project.project,
    () => player.setProject(toRaw(project.project)),
    { deep: true, immediate: true },
  );
  provideService('player', {
    made: (trackId, insertId) => player.made(trackId, insertId),
    meters: () => player.meters(),
    listening: () => player.listening(),
    monitor: (trackId, source) => player.monitor(trackId, source),
    hold: (trackId, pitch, velocity) => player.hold(trackId, pitch, velocity),
    render: ({ trackId, masterInserts } = {}) =>
      renderProject(toRaw(project.project), store, project.project.sampleRate, trackId, instruments, effects, masterInserts, noteEffects),
  });
  return player;
}
