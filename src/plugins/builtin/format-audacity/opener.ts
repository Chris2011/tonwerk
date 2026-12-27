import { shallowRef } from 'vue';
import { AppError, type PluginContext } from '@/plugin-api';
import type { LeftOut } from './readProject';

export interface Outcome {
  name: string;
  leftOut: LeftOut[];
  /** Where it is open now. */
  to: '/sound-editor' | '/studio/song';
}
export type Opener = ReturnType<typeof createOpener>;

/** Opens one project at a time, and says how far it is. */
export function createOpener(ctx: PluginContext) {
  const reading = shallowRef<{ name: string; done: number }>();
  /** Of a project that did not come along whole: read before going on. */
  const outcome = shallowRef<Outcome>();

  async function execute<T>(id: string, params: object): Promise<T> {
    const result = await ctx.commands.execute<T>(id, params);
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }

  async function open(file: File): Promise<void> {
    if (reading.value) {
      throw new AppError('format-audacity.busy', 'Another project is being opened');
    }
    outcome.value = undefined;
    const say = (done: number) => (reading.value = { name: file.name, done });
    say(0);
    try {
      const { openProject } = await import('./openProject');
      const toEditor = ctx.commands.list().some((c) => c.id === 'sound-editor.open-sound');
      const { sound, song, leftOut } = await openProject(file, ctx.services.get('audio'), ctx.services.get('formats'), {
        toEditor,
        progress: say,
      });
      if (sound) {
        await execute('sound-editor.open-sound', sound);
      } else {
        await execute('project.open', { id: await execute<string>('project.import', { project: song }) });
      }
      const to = sound ? '/sound-editor' : '/studio/song';
      if (leftOut.length) {
        outcome.value = { name: file.name, leftOut, to };
      } else {
        await ctx.ui.navigate(to);
      }
    } finally {
      reading.value = undefined;
    }
  }

  return { reading, outcome, open };
}
