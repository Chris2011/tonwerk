import type { PluginContext } from '@/plugin-api';
import type { SongPlan } from './songs';

/** Runs a command and gives back what it gives; throws its error. */
export async function execute<R>(ctx: Pick<PluginContext, 'commands'>, id: string, params?: unknown): Promise<R> {
  const result = await ctx.commands.execute<R>(id, params);
  if (!result.ok) {
    throw result.error;
  }
  return result.value;
}

/**
 * Sets the open, empty song up as a template says – through the commands of the beat maker, the mixer and the core, so a
 * template knows nothing of them but names. What a plugin that is switched off would do is left out.
 */
export async function fill(ctx: PluginContext, song: SongPlan): Promise<void> {
  const run = <R>(id: string, params: unknown) => execute<R>(ctx, id, params);
  const has = (id: string) => ctx.commands.list().some((c) => c.id === id);
  const { t } = ctx.i18n;
  const effects = ctx.services.get('effects').list();

  await run('project.setTempo', { bpm: song.bpm });
  let bar = 0;
  for (const [part, bars] of song.parts) {
    await run('section.add', { name: t(`templates.parts.${part}`), startBar: bar, endBar: bar + bars });
    bar += bars;
  }
  if (song.beat && has('beat-maker.through')) {
    const clipId = await run<string>('beat-maker.add', { beat: song.beat });
    await run('beat-maker.through', { clipId });
  }
  const voices: string[] = [];
  const ducked: { trackId: string; id: string }[] = [];
  for (const track of song.tracks) {
    const trackId = await run<string>('track.add', { kind: track.kind, name: t(`templates.tracks.${track.id}`) });
    await run('track.set', { id: trackId, instrumentId: track.instrumentId, volumeDb: track.volumeDb });
    for (const [effect, preset] of track.effects ?? []) {
      const params = effects.find((e) => e.id === effect)?.presets.find((p) => p.id === preset)?.params;
      if (params) {
        const id = await run<string>('insert.add', { trackId, effect, params });
        if (track.ducked) {
          ducked.push({ trackId, id });
        }
      }
    }
    if (has('mixer.smart')) {
      for (const [knob, value] of Object.entries(track.knobs ?? {})) {
        await run('mixer.smart', { trackId, knob, value });
      }
    }
    if (track.voice) {
      voices.push(trackId);
    }
  }
  if (voices.length) {
    const key = await run<string>('folder.add', { name: t('templates.tracks.voices'), trackIds: voices });
    for (const slot of ducked) {
      await run('insert.set', { ...slot, key });
    }
  }
}
