import { computed, type DeepReadonly } from 'vue';
import { useI18n } from 'vue-i18n';
import { keyFor, noteText, type KeyMode } from '@/theory/keys';
import { showNote } from '@/theory/showNote';
import type { Project } from './types';

const MODES: KeyMode[] = ['major', 'minor'];

/** The key of the open song for a select: C major while it names none. `run` carries out the command that sets it. */
export function useSongKey(project: () => DeepReadonly<Project>, run: (command: string, params: unknown) => unknown) {
  const { t } = useI18n();
  const now = computed(() => project().keyMap[0] ?? { tonic: 0, mode: 'major' as const });
  return {
    key: computed({
      get: () => `${now.value.tonic}:${now.value.mode}`,
      set: (value: string) => {
        const [tonic, mode] = value.split(':');
        void run('project.setKey', { tonic: Number(tonic), mode });
      },
    }),
    options: computed(() =>
      MODES.flatMap((mode) =>
        Array.from({ length: 12 }, (_, tonic) => {
          const { letter, accidental } = keyFor(tonic, mode);
          return { value: `${tonic}:${mode}`, label: t(`songKey.${mode}`, { note: showNote(noteText(letter, accidental)) }) };
        }),
      ),
    ),
    label: computed(() => t('songKey.label')),
    /** To work with: the key itself. */
    now: computed(() => keyFor(now.value.tonic, now.value.mode)),
  };
}
