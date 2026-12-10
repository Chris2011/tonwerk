import { toRaw, watch } from 'vue';
import type { AudioService } from '@/audio/startAudio';
import type { ProjectStore } from '@/project/projectStore';
import { AppError } from '@/shared/errors';
import { toast } from '@/toast/toasts';
import { ProjectPlayer } from './projectPlayer';

/** The player of the open project: follows every change of it, undo and remote control included. */
export function startPlayer({ engine, song, store }: AudioService, project: ProjectStore): ProjectPlayer {
  const player = new ProjectPlayer({
    engine,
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
  return player;
}
