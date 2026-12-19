import { API_VERSION, AppError, songEnd, type Plugin } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import icon from './icon.svg';
import { inScale, lay, LOOPS, MOODS, type Loop } from './loops';
import { createOwn, songScale } from './own';
import { createPreview } from './preview';

const ID = { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } as const;
let preview: ReturnType<typeof createPreview> | undefined;

/** Ready-made phrases to build a song from. They are notes, so they play in its tempo and key and can be edited. */
export const loopsPlugin: Plugin = {
  manifest: {
    id: 'loops',
    name: 'loops.name',
    description: 'loops.description',
    icon,
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
    package: 'studiowerk',
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const own = createOwn(ctx);
    const listen = createPreview(ctx);
    preview = listen;
    const nameOf = (id: string) => ctx.i18n.t(`loops.names.${id}`);
    async function run<R>(id: string, params: unknown): Promise<R> {
      const result = await ctx.commands.execute<R>(id, params);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    }
    /** A loop of either kind, in the key of the open song. */
    async function find(id: string): Promise<Loop & { name: string; bpm?: number }> {
      const ready = LOOPS.find((l) => l.id === id);
      if (ready) {
        return { ...inScale(ready, 0, songScale(ctx)), name: nameOf(id), bpm: MOODS[ready.mood].bpm };
      }
      const mine = (await own.list()).find((l) => l.id === id);
      if (!mine) {
        throw new AppError('loops.notFound', 'Loop not found', { id });
      }
      return inScale(mine, mine.scale, songScale(ctx));
    }
    ctx.ui.registerRoute({ path: '/loops', component: () => import('./LoopsView.vue'), props: { ctx, listen } });
    ctx.commands.register({ id: 'loops.open', title: 'loops.open', category: 'project', run: () => ctx.ui.navigate('/loops') });
    ctx.commands.register({
      id: 'loops.list',
      title: 'loops.commands.list',
      palette: false,
      readOnly: true,
      description: `The loops: id, name and length (ticks, 3840 a bar), those of the app with mood (${Object.keys(MOODS).join(', ')}) and player, your own with \`own\`. Loops of one mood go together.`,
      run: async () => [
        ...(await own.list()).map(({ id, name, lengthTicks }) => ({ id, name, lengthTicks, own: true })),
        ...LOOPS.map(({ id, mood, player, lengthTicks }) => ({ id, name: nameOf(id), mood, player, lengthTicks })),
      ],
    });
    ctx.commands.register({
      id: 'loops.listen',
      title: 'loops.commands.listen',
      palette: false,
      description: 'Plays a loop over and over without putting it into the song – with the song if that plays; without `id` it stops.',
      params: { type: 'object', properties: { id: { type: 'string' }, startTick: { type: 'number', minimum: 0 } } },
      run: async (p?: { id?: string; startTick?: number }) => {
        if (p?.id === undefined) {
          listen.stop();
          return;
        }
        const loop = await find(String(p.id));
        const { tracks, tempoMap } = ctx.project.get();
        await listen.play(loop, p.startTick ?? 0, (!tracks.length && loop.bpm) || tempoMap[0]?.bpm || 120);
      },
    });
    ctx.commands.register({
      id: 'loops.add',
      title: 'loops.commands.add',
      palette: false,
      undoable: true,
      description:
        'Lays a loop into the open song, over and over from `startTick` to `endTick` (default: all of the song), in its key, on the track with its sound or a new one; another loop there gives way. A song without tracks takes the tempo of the loop too. Returns the id of the track.',
      params: {
        type: 'object',
        properties: { id: { type: 'string' }, startTick: { type: 'number', minimum: 0 }, endTick: { type: 'number', minimum: 1 } },
        required: ['id'],
      },
      run: async (p: { id: string; startTick?: number; endTick?: number }) => {
        const loop = await find(String(p?.id));
        const project = ctx.project.get();
        if (!project.tracks.length && loop.bpm) {
          await run('project.setTempo', { bpm: loop.bpm });
        }
        const { store } = ctx.services.get('audio');
        const start = p.startTick ?? 0;
        const end = p.endTick ?? (await songEnd(project, (id) => store.info(id)));
        if (!(start >= 0 && end > start)) {
          throw new AppError('clip.invalid', 'A loop needs a stretch of the song');
        }
        const names = new Set([...LOOPS.map((l) => nameOf(l.id)), ...(await own.list()).map((l) => l.name)]);
        for (const track of ctx.project.get().tracks) {
          if (track.kind === 'instrument' && 'instrumentId' in track.instrument && track.instrument.instrumentId === loop.instrumentId) {
            const clips = lay(track.clips, loop, start, end, (c) => !!c.name && names.has(c.name));
            if (clips) {
              await run('noteClip.setAll', { trackId: track.id, clips });
              return track.id;
            }
          }
        }
        const ready = LOOPS.find((l) => l.id === loop.id);
        const trackId = await run<string>('track.add', {
          kind: 'instrument',
          name: ready ? ctx.i18n.t(`loops.players.${ready.player}`) : loop.name,
        });
        await run('track.set', { id: trackId, instrumentId: loop.instrumentId });
        await run('noteClip.setAll', { trackId, clips: lay([], loop, start, end, () => true) });
        return trackId;
      },
    });
    ctx.commands.register({
      id: 'loops.keep',
      title: 'loops.commands.keep',
      palette: false,
      description: 'Keeps a clip of notes of the open song as a loop of your own. Returns its id.',
      params: { type: 'object', properties: { clipId: { type: 'string' } }, required: ['clipId'] },
      run: async (p: { clipId: string }) => {
        const id = await own.keep(String(p?.clipId));
        ctx.ui.toast({ kind: 'success', text: 'loops.kept' });
        return id;
      },
    });
    ctx.commands.register({
      id: 'loops.rename',
      title: 'loops.commands.rename',
      palette: false,
      description: 'Gives a loop of your own another name.',
      params: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } }, required: ['id', 'name'] },
      run: (p: { id: string; name: string }) => own.rename(String(p?.id), String(p?.name ?? '')),
    });
    ctx.commands.register({
      id: 'loops.remove',
      title: 'loops.commands.remove',
      palette: false,
      description: 'Deletes a loop of your own for good; where it plays in songs it stays.',
      params: ID,
      run: (p: { id: string }) => own.remove(String(p?.id)),
    });
    ctx.glossary.registerTerm({ id: 'loop-phrase', title: 'loops.term.title', text: 'loops.term.text' });
  },
  deactivate() {
    preview?.dispose();
    preview = undefined;
  },
};
