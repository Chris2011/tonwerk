import { toRaw, watch } from 'vue';
import type { AudioService } from '@/audio/startAudio';
import type { ProjectStore } from '@/project/projectStore';
import { AppError } from '@/shared/errors';
import { toast } from '@/toast/toasts';
import { provideService } from '@/plugin-host/serviceRegistry';
import type { InstrumentRegistry } from '@/instruments/instruments';
import { ProjectPlayer } from './projectPlayer';
import { renderProject } from './render';

/** The player for plugins: `ctx.services.get('player')`. */
export interface PlayerService {
  /**
   * The open project played into a buffer (stereo, at the project's sample rate): the mix, or one track with `trackId`.
   * Throws `export.empty`, or `audio.notFound` when a recording is missing.
   */
  render(options?: { trackId?: string }): Promise<AudioBuffer>;
}

declare module '@/plugin-api' {
  interface ServiceMap {
    player: PlayerService;
  }
}

/** The player of the open project: follows every change of it, undo and remote control included. */
export function startPlayer({ engine, song, store }: AudioService, project: ProjectStore, instruments: InstrumentRegistry): ProjectPlayer {
  const player = new ProjectPlayer({
    engine,
    instruments,
    song,
    store,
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
    render: ({ trackId } = {}) => renderProject(toRaw(project.project), store, project.project.sampleRate, trackId, instruments),
  });
  return player;
}
