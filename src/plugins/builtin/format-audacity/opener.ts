import { shallowRef } from 'vue';
import { AppError, unzip, type PluginContext } from '@/plugin-api';
import { projectsIn } from './chosen';
import type { Files } from './readOldProject';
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
  /** Several projects lie in what was chosen: which one? */
  const choice = shallowRef<{ files: Files; paths: string[] }>();

  async function execute<T>(id: string, params: object): Promise<T> {
    const result = await ctx.commands.execute<T>(id, params);
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }

  /** Opens the project among the files, or in the ZIP they are; of several the one at `path`. */
  async function open(files: Files, path?: string): Promise<void> {
    if (reading.value) {
      throw new AppError('format-audacity.busy', 'Another project is being opened');
    }
    outcome.value = undefined;
    choice.value = undefined;
    let name = path ?? files.keys().next().value ?? '';
    const say = (done: number) => (reading.value = { name, done });
    say(0);
    try {
      if (files.size === 1 && /\.zip$/i.test(name)) {
        files = await unzip(await files.get(name)!()).catch((error: unknown) => {
          throw new AppError('format-audacity.notProject', String(error));
        });
      }
      const paths = path === undefined ? projectsIn(files) : [path];
      if (paths.length > 1) {
        choice.value = { files, paths };
        return;
      }
      const data = files.get(paths[0] ?? '');
      if (!data) {
        throw new AppError('format-audacity.notProject', 'No project among the files');
      }
      name = paths[0]!.slice(paths[0]!.lastIndexOf('/') + 1);
      say(0);
      const file = new File([await data()], name);
      const { openProject } = await import('./openProject');
      const toEditor = ctx.commands.list().some((c) => c.id === 'sound-editor.open-sound');
      const { sound, song, leftOut } = await openProject(file, ctx.services.get('audio'), ctx.services.get('formats'), {
        files,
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
        outcome.value = { name, leftOut, to };
      } else {
        await ctx.ui.navigate(to);
      }
    } finally {
      reading.value = undefined;
    }
  }

  return { reading, outcome, choice, open };
}
