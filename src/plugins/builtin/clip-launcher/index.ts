import { API_VERSION, AppError, songParts, type Plugin } from '@/plugin-api';
import { gridOf } from './grid';
import { createLauncher } from './launcher';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';

let launcher: ReturnType<typeof createLauncher> | undefined;

/** The song as a grid to jam with: its parts are scenes, its instrument tracks columns; what is launched begins on the next bar. */
export const clipLauncherPlugin: Plugin = {
  manifest: {
    id: 'clip-launcher',
    name: 'clip-launcher.name',
    description: 'clip-launcher.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const play = createLauncher(ctx);
    launcher = play;
    const { store } = ctx.services.get('audio');

    async function grid() {
      const project = ctx.project.get();
      const parts = await songParts(project, (id) => store.info(id));
      return {
        scenes: parts.map((p, i) => ({
          name: p.name ?? ctx.i18n.t('clip-launcher.scene', { n: i + 1 }),
          bars: [p.bars[0] + 1, p.bars[1]] as const,
        })),
        columns: gridOf(project, parts),
      };
    }

    ctx.ui.registerRoute({ path: '/clip-launcher', component: () => import('./LauncherView.vue'), props: { ctx, state: play.state } });
    ctx.commands.register({
      id: 'clip-launcher.open',
      title: 'clip-launcher.open',
      category: 'project',
      run: () => ctx.ui.navigate('/clip-launcher'),
    });
    ctx.commands.register({
      id: 'clip-launcher.grid',
      title: 'clip-launcher.commands.grid',
      palette: false,
      description:
        'The open song as a grid: `scenes` are its parts (name, first and last bar), `columns` its instrument tracks (`trackId`, `name`) with a slot for each scene, `filled` where the track plays notes there.',
      run: async () => {
        const { scenes, columns } = await grid();
        return {
          scenes: scenes.map(({ name, bars }) => ({ name, bars })),
          columns: columns.map(({ trackId, name, slots }) => ({ trackId, name, filled: slots.map(Boolean) })),
        };
      },
    });
    ctx.commands.register({
      id: 'clip-launcher.launch',
      title: 'clip-launcher.commands.launch',
      palette: false,
      description:
        'Plays a scene (index into `scenes` of `clip-launcher.grid`) over and over: in all columns, or only in `trackIds`. While something plays, it begins on the next bar. A column without notes in the scene stops. The song itself stops.',
      params: {
        type: 'object',
        properties: { scene: { type: 'integer', minimum: 0 }, trackIds: { type: 'array', items: { type: 'string' } } },
        required: ['scene'],
      },
      run: async ({ scene, trackIds }: { scene: number; trackIds?: string[] }) => {
        const { scenes, columns } = await grid();
        if (!Number.isInteger(scene) || !scenes[scene]) {
          throw new AppError('clip-launcher.noScene', 'No such scene', { n: scene + 1 });
        }
        await play.launch(
          columns.filter((c) => !trackIds || trackIds.includes(c.trackId)),
          scene,
        );
      },
    });
    ctx.commands.register({
      id: 'clip-launcher.stop',
      title: 'clip-launcher.commands.stop',
      palette: false,
      description: 'Stops the launched clips on the next bar: all, or those of `trackIds`.',
      params: { type: 'object', properties: { trackIds: { type: 'array', items: { type: 'string' } } } },
      run: ({ trackIds }: { trackIds?: string[] } = {}) => play.stop(trackIds),
    });
    ctx.glossary.registerTerm({ id: 'scene', title: 'clip-launcher.terms.scene.title', text: 'clip-launcher.terms.scene.text' });
  },
  deactivate() {
    launcher?.dispose();
    launcher = undefined;
  },
};
