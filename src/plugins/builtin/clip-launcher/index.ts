import { API_VERSION, AppError, songEnd, songParts, timelineOf, type Plugin } from '@/plugin-api';
import { gridOf, jamOf } from './grid';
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

    async function run<R>(id: string, params: unknown): Promise<R> {
      const result = await ctx.commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    }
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

    ctx.ui.registerRoute({
      path: '/clip-launcher',
      component: () => import('./LauncherView.vue'),
      props: { ctx, state: play.state, recording: play.recording },
    });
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
    ctx.commands.register({
      id: 'clip-launcher.record',
      title: 'clip-launcher.commands.record',
      palette: false,
      description:
        'Records what is launched from now on (from the bar that plays; with nothing playing from the first launch), until `clip-launcher.keep`.',
      run: () => play.record(),
    });
    ctx.commands.register({
      id: 'clip-launcher.keep',
      title: 'clip-launcher.commands.keep',
      palette: false,
      undoable: true,
      description:
        'Ends the recording with the bar that plays and lays the jam after the end of the song: a clip for each scene a track played, a part for each scene launched. Nothing in the song is changed. Returns the bar the jam begins at (1 = the first).',
      run: async () => {
        const recording = play.finish();
        const jam = recording && jamOf(recording);
        if (!recording || !jam?.clips.size) {
          throw new AppError('clip-launcher.nothing', 'Nothing was launched while recording');
        }
        const { scenes } = await grid();
        const name = (scene: number) => scenes[scene]?.name ?? ctx.i18n.t('clip-launcher.scene', { n: scene + 1 });
        const project = ctx.project.get();
        const timeline = timelineOf(project);
        const end = await songEnd(project, (id) => store.info(id));
        const bar = end > 0 ? timeline.bar(end - 1) + 1 : 0;
        const at = timeline.barStart(bar);
        for (const [trackId, clips] of jam.clips) {
          const track = project.tracks.find((t) => t.id === trackId && t.kind === 'instrument');
          if (track?.kind === 'instrument') {
            const laid = clips.map(({ scene, startTick, ...clip }) => ({ ...clip, name: name(scene), startTick: at + startTick }));
            await run('noteClip.setAll', { trackId, clips: [...track.clips, ...laid] });
          }
        }
        // shortcut: bars counted in the meter at the song's start, like the launcher plays; count with the timeline when meters change
        for (const part of jam.parts) {
          const [startBar, endBar] = [part.startTick, part.endTick].map((tick) => bar + Math.round(tick / recording.barTicks)) as [
            number,
            number,
          ];
          if (endBar > startBar) {
            await run('section.add', { name: name(part.scene), startBar, endBar });
          }
        }
        return bar + 1;
      },
    });
    ctx.glossary.registerTerm({ id: 'scene', title: 'clip-launcher.terms.scene.title', text: 'clip-launcher.terms.scene.text' });
  },
  deactivate() {
    launcher?.dispose();
    launcher = undefined;
  },
};
