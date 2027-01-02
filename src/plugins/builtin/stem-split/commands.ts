import { AppError, type PluginContext } from '@/plugin-api';
import type { Model } from './model';
import { RATE, STEMS, type Stem } from './split';
import type { Splitter } from './splitter';

export interface Asked {
  clipId: string;
  /** Each on a track of its own; the others together on one more. Default: all four. */
  stems?: Stem[];
  /** Whether what is not in `stems` gets a track too. */
  rest?: boolean;
}
export interface Part {
  /** What is on the track, more than one for what stayed together. */
  stems: Stem[];
  trackId: string;
  clipId: string;
}

type Song = ReturnType<PluginContext['project']['get']>;
export const recordingsOf = ({ tracks }: Song) =>
  tracks.flatMap((track) => (track.kind === 'audio' ? track.clips.map((clip) => ({ track, clip })) : []));

export function groupsOf({ stems = [...STEMS], rest = true }: Omit<Asked, 'clipId'>): Stem[][] {
  const left = STEMS.filter((stem) => !stems.includes(stem));
  return [...STEMS.filter((stem) => stems.includes(stem)).map((stem) => [stem]), ...(rest && left.length ? [left] : [])];
}

/** A recording of the song becomes several tracks: taken apart first, which takes a while, then written in one undo step. */
export function registerStemSplit(ctx: PluginContext, splitter: Splitter, model: Pick<Model, 'look'>): void {
  const { store } = ctx.services.get('audio');
  async function run<R>(id: string, params: unknown): Promise<R> {
    const result = await ctx.commands.execute<R>(id, params);
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }
  const has = (id: string) => ctx.commands.list().some((c) => c.id === id);
  function find(id: string) {
    const found = recordingsOf(ctx.project.get()).find(({ clip }) => clip.id === id);
    if (!found) {
      throw new AppError('clip.notFound', 'No audio clip has this id', { id: String(id) });
    }
    return found;
  }

  ctx.commands.register({
    id: 'stem-split.split',
    title: 'stem-split.commands.split',
    palette: false,
    description:
      'Takes a recording of a whole band in the open song (an audio clip) apart into tracks: `vocals`, `drums`, `bass` and `other` (guitars, keys and the rest). Stems not asked for stay together on one more track, so `["vocals"]` gives the vocals and the music without them. The recording is muted, not changed; when nothing else is in the song, its tempo follows the recording. Takes a minute or more for a song. Needs a model the user loads once on the page `/stem-split`; without it, `stem-split.noModel`. Returns `stems`, `trackId` and `clipId` of each new track.',
    params: {
      type: 'object',
      properties: {
        clipId: { type: 'string', description: 'An audio clip of project.get' },
        stems: {
          type: 'array',
          items: { type: 'string', enum: [...STEMS] },
          description: 'Each on a track of its own; default: all four',
        },
        rest: { type: 'boolean', description: 'Whether the stems not asked for get a track together; default: true' },
      },
      required: ['clipId'],
    },
    run: async (p: Asked): Promise<Part[]> => {
      const { sourceId, offsetSamples, lengthSamples } = find(p?.clipId).clip;
      if (p.stems && !(Array.isArray(p.stems) && p.stems.length && p.stems.every((stem) => STEMS.includes(stem)))) {
        throw new AppError('stem-split.invalid', `One or more of ${STEMS.join(', ')}`);
      }
      if (!(await model.look())) {
        throw new AppError('stem-split.noModel', 'The model is not on this device');
      }
      const { id, originalRate } = await store.atRate(sourceId, RATE);
      const at = (samples: number) => Math.round((samples * RATE) / originalRate);
      const channels = (await store.read(id, at(offsetSamples), at(lengthSamples))).slice(0, 2);
      if (!channels[0]?.length) {
        throw new AppError('stem-split.failed', 'The recording is empty');
      }
      const groups = groupsOf(p);
      const sources = await splitter.split(channels, groups);
      return run<Part[]>('stem-split.write', { clipId: p.clipId, groups, sources });
    },
  });
  ctx.commands.register({
    id: 'stem-split.write',
    title: 'stem-split.commands.split',
    palette: false,
    remote: false,
    undoable: true,
    run: async ({ clipId, groups, sources }: { clipId: string; groups: Stem[][]; sources: string[] }): Promise<Part[]> => {
      const song = ctx.project.get();
      // nothing else in the song: its bars fit the recording before there are several, and notes written later fit them too
      if (song.tracks.reduce((sum, t) => sum + ('clips' in t ? t.clips.length : 0), 0) === 1 && has('audio-tools.smartTempo')) {
        const followed = await ctx.commands.execute('audio-tools.smartTempo', { id: clipId });
        if (!followed.ok && followed.error.code !== 'audio-tools.noBeat') {
          throw followed.error;
        }
      }
      const { track, clip } = find(clipId);
      // as they were before the new tracks
      const { name } = track;
      const { startTick, gainDb, fadeInSamples, fadeOutSamples, fixedTempo } = clip;
      const scale = RATE / (await store.info(clip.sourceId)).sampleRate;
      const parts: Part[] = [];
      for (const [i, stems] of groups.entries()) {
        const sourceId = sources[i]!;
        const { frames } = await store.info(sourceId);
        const what = ctx.i18n.t(
          stems.length > 1
            ? `stem-split.together.${stems.length === 3 && !stems.includes('vocals') ? 'music' : 'rest'}`
            : `stem-split.stems.${stems[0]}`,
        );
        // sounds like the track it comes from, effects and all
        const trackId = await run<string>('track.addLike', { track: { ...track, name: `${name} – ${what}` } });
        const id = await run<string>('clip.add', { trackId, sourceId, startTick, offsetSamples: 0, lengthSamples: frames });
        const fadeIn = Math.min(frames, Math.round(fadeInSamples * scale));
        const fadeOut = Math.min(frames - fadeIn, Math.round(fadeOutSamples * scale));
        await run('clip.set', { id, gainDb, fadeInSamples: fadeIn, fadeOutSamples: fadeOut, ...(fixedTempo && { fixedTempo }) });
        parts.push({ stems, trackId, clipId: id });
      }
      // the recording is muted; other clips of its track are still to be heard, so it goes to a track of its own
      let muted = track.id;
      if (track.clips.length > 1) {
        muted = await run<string>('track.addLike', { track });
        await run('clip.move', { id: clipId, startTick, trackId: muted });
      }
      await run('track.set', { id: muted, mute: true });
      return parts;
    },
  });
}
