import { AppError, timelineOf, type PluginContext } from '@/plugin-api';
import { normaliseDb, peakOf, soundRanges } from './analyse';

/** Fades where silence was cut away (ms): no click at the new edges. */
const EDGE_MS = 5;

/** Tools for a clip of a recording; each one undo step, built of the core's clip commands. */
export function registerAudioTools(ctx: PluginContext): void {
  const store = ctx.services.get('audio').store;
  function find(id: string) {
    for (const track of ctx.project.get().tracks) {
      const clip = track.kind === 'audio' ? track.clips.find((c) => c.id === id) : undefined;
      if (clip) {
        return { trackId: track.id, clip: { ...clip } };
      }
    }
    throw new AppError('clip.notFound', 'No audio clip has this id', { id });
  }
  async function run<R>(id: string, params: unknown): Promise<R> {
    const result = await ctx.commands.execute<R>(id, params);
    if (!result.ok) {
      throw result.error;
    }
    return result.value;
  }
  const audioOf = async (clip: { sourceId: string; offsetSamples: number; lengthSamples: number }) => ({
    channels: await store.read(clip.sourceId, clip.offsetSamples, clip.lengthSamples),
    rate: (await store.info(clip.sourceId)).sampleRate,
  });
  const CLIP = { type: 'string', description: 'Clip id' } as const;

  ctx.commands.register({
    id: 'audio-tools.normalise',
    title: 'audio-tools.commands.normalise',
    palette: false,
    undoable: true,
    description: 'Sets the gain of an audio clip so that its loudest sample reaches `targetDb` (default −1 dB). Returns the gain.',
    params: { type: 'object', properties: { id: CLIP, targetDb: { type: 'number', minimum: -24, maximum: 0 } }, required: ['id'] },
    run: async (p: { id: string; targetDb?: number }) => {
      const { clip } = find(p?.id);
      const { channels } = await audioOf(clip);
      const gainDb = Math.max(-60, Math.min(12, Math.round(normaliseDb(peakOf(channels), p.targetDb ?? -1) * 10) / 10));
      await run('clip.set', { id: clip.id, gainDb });
      return gainDb;
    },
  });

  ctx.commands.register({
    id: 'audio-tools.reverse',
    title: 'audio-tools.commands.reverse',
    palette: false,
    undoable: true,
    description:
      'Plays an audio clip backwards: a reversed copy of its audio takes its place (the recording itself stays). Returns the new clip id.',
    params: { type: 'object', properties: { id: CLIP }, required: ['id'] },
    run: async (p: { id: string }) => {
      const { trackId, clip } = find(p?.id);
      const { channels, rate } = await audioOf(clip);
      const writer = await store.create({ sampleRate: rate, channels: channels.length });
      writer.write(channels.map((c) => c.slice().reverse()));
      const source = await writer.finish();
      const id = await run<string>('clip.add', {
        trackId,
        sourceId: source.id,
        startTick: clip.startTick,
        offsetSamples: 0,
        lengthSamples: source.frames,
      });
      await run('clip.set', { id, gainDb: clip.gainDb, fadeInSamples: clip.fadeOutSamples, fadeOutSamples: clip.fadeInSamples });
      await run('clip.remove', { id: clip.id });
      return id;
    },
  });

  ctx.commands.register({
    id: 'audio-tools.stripSilence',
    title: 'audio-tools.commands.stripSilence',
    palette: false,
    undoable: true,
    description:
      'Cuts the quiet parts out of an audio clip: a clip for each stretch louder than `thresholdDb` (default −50), short pauses kept. Returns how many clips there are now.',
    params: { type: 'object', properties: { id: CLIP, thresholdDb: { type: 'number', minimum: -80, maximum: -10 } }, required: ['id'] },
    run: async (p: { id: string; thresholdDb?: number }) => {
      const { trackId, clip } = find(p?.id);
      const { channels, rate } = await audioOf(clip);
      const ranges = soundRanges(channels, rate, { thresholdDb: p.thresholdDb ?? -50 });
      if (!ranges.length) {
        throw new AppError('audio-tools.allSilent', 'The clip is silent all through');
      }
      if (ranges.length === 1 && ranges[0]!.start === 0 && ranges[0]!.end === clip.lengthSamples) {
        return 1;
      }
      const timeline = timelineOf(ctx.project.get());
      const fade = Math.round((EDGE_MS / 1000) * rate);
      for (const { start, end } of ranges) {
        const startTick = timeline.tick(timeline.ms(clip.startTick) + (start / rate) * 1000);
        const id = await run<string>('clip.add', {
          trackId,
          sourceId: clip.sourceId,
          startTick,
          offsetSamples: clip.offsetSamples + start,
          lengthSamples: end - start,
        });
        await run('clip.set', {
          id,
          gainDb: clip.gainDb,
          fadeInSamples: start === 0 ? clip.fadeInSamples : fade,
          fadeOutSamples: end === clip.lengthSamples ? clip.fadeOutSamples : fade,
        });
      }
      await run('clip.remove', { id: clip.id });
      return ranges.length;
    },
  });
}
